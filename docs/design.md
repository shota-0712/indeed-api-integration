# 設計ドキュメント

## このプロジェクトの目的

Indeed Sponsored Jobs API から日次広告レポート CSV を取得し、Google Drive の所定フォルダに保存する。
保存後、**既存の Drive → BigQuery 連携** によって BigQuery のテーブルに取り込まれる。

## 責務境界

このプロジェクトの責務は **「Indeed → CSV → Drive 保存」** までで明確に止める。

| 工程                                         | 担当                  |
| -------------------------------------------- | --------------------- |
| Indeed Sponsored Jobs API からのレポート取得 | **本プロジェクト**    |
| レポート CSV の Google Drive 保存            | **本プロジェクト**    |
| 保存ごとの manifest JSON 生成・保存          | **本プロジェクト**    |
| Drive → BigQuery 取り込み                    | **対象外** (既存連携) |
| BigQuery テーブルのスキーマ管理              | **対象外** (既存連携) |
| ダッシュボード・レポーティング               | **対象外**            |

責務を分けることで、Indeed 側の仕様変更と BigQuery 側の取り込み仕様変更を独立に扱える。
manifest JSON はこの責務境界を跨いだ **連絡役** として置く (詳細は後述)。

## 全体アーキテクチャ

```
┌────────────────────┐
│  Cloud Scheduler   │  cron (JST 日次)
└─────────┬──────────┘
          │ HTTP (OIDC)
          ▼
┌────────────────────┐
│  Cloud Run Job     │  本リポジトリのコンテナ
│  ─────────────     │
│  1. config 読み込み │
│  2. report 日付決定 │
│  3. Indeed API     │──► OAuth2 → submit → poll → CSV ダウンロード
│  4. Drive 保存     │──► csv/  に CSV upsert
│  5. manifest 生成  │
│  6. Drive 保存     │──► json/ に manifest upsert
│  7. ログ + exit    │
└────────────────────┘
          │
          ▼
┌────────────────────┐
│  Google Drive      │
│  IndeedAPI/        │
│  ├── csv/          │
│  └── json/         │
└─────────┬──────────┘
          │
          │ (本プロジェクトの責務はここまで)
          │
          ▼
┌────────────────────┐
│  既存連携          │  Drive → BigQuery
│  (別プロジェクト)  │
└────────────────────┘
```

## レイヤ構成

```
src/
├── index.ts        ← Cloud Run Job のエントリ。jobs を呼ぶだけ
├── config.ts       ← env を zod で読み取り
├── domain/         ← I/O なしの純粋ロジック
│   ├── reportDate.ts        日付フォーマット変換 / JST 前日算出
│   ├── reportFileName.ts    CSV / JSON のファイル名生成
│   └── manifest.ts          Manifest 型と buildManifest()
├── utils/          ← 副作用を伴うが汎用のユーティリティ
│   ├── logger.ts            構造化 JSON ログ + secret マスク
│   ├── retry.ts             exponential backoff + jitter
│   └── sleep.ts
├── clients/        ← 外部 API クライアント (Issue 4 で実装)
│   ├── indeedAuth.ts        OAuth2 client credentials
│   ├── indeedReportClient.ts submit / poll / download
│   └── indeedTypes.ts       zod スキーマ
├── storage/        ← Google Drive ストレージ (Issue 3 で実装)
│   ├── storageTypes.ts      Storage interface
│   ├── driveStorage.ts      命名・パス組立を含むエントリ
│   └── googleDriveStorage.ts googleapis 実装
└── jobs/           ← orchestration (Issue 5 で実装)
    └── runDailyReport.ts
```

依存方向は **`jobs → (clients, storage) → utils → domain`** の単方向。
`domain` は他のどの層にも依存しない (テストで I/O を介さず全分岐を網羅できる)。

## レポート対象日の決定

- 既定: **JST の前日** (Indeed のレポートは前日分が確定している前提)
- env `REPORT_DATE` (`YYYY-MM-DD`) が指定されていればそれを優先する (再実行・リプレイ用)
- 日付計算は `domain/reportDate.ts` に閉じる。`Date` を直接使ったローカルタイム依存のロジックを書かない

## ファイル命名と Drive 構造

```
IndeedAPI/
├── csv/
│   └── indeed_sponsored_jobs_YYYYMMDD_v8.csv
└── json/
    └── manifest_YYYYMMDD_v8.json
```

- `YYYYMMDD` はレポート対象日 (JST)
- `v8` は `REPORT_VERSION` env が設定する (既定 `8`)
- 日付フォルダは作らない (理由は [drive-layout.md](drive-layout.md))

## manifest の役割

manifest JSON は「Indeed → Drive」と「Drive → BigQuery」を分離するための **境界面のメタデータ** 。

```jsonc
{
  "source": "indeed_sponsored_jobs",
  "report_date": "YYYY-MM-DD",
  "report_date_compact": "YYYYMMDD",
  "report_version": "8",
  "report_id": "<Indeed が返す report id>",
  "csv_file_name": "indeed_sponsored_jobs_YYYYMMDD_v8.csv",
  "csv_drive_path": "IndeedAPI/csv/indeed_sponsored_jobs_YYYYMMDD_v8.csv",
  "row_count": 123,
  "fetched_at": "2026-05-05T05:00:00+09:00",
  "status": "success",
  "error_message": null,
}
```

特性:

- **失敗時も書く**。`status: "failed"` + `error_message` で証跡を残す。BigQuery 連携側で「その日のデータが揃わなかった」を検知できる。
- **行数を含む**。BigQuery 取り込み後の件数突合に使える。
- **CSV ファイルへの参照を含む**。Drive 上の対応関係が manifest 単体で完結する。

## Cloud Run Job 構成 (Phase 2 で確定)

| 項目            | 想定値                                                           |
| --------------- | ---------------------------------------------------------------- |
| ランタイム      | Node.js 22 LTS                                                   |
| メモリ          | 512 MiB (CSV サイズ次第で増やす)                                 |
| CPU             | 1                                                                |
| Task timeout    | 30 分 (Indeed のレポート生成が遅い場合に備え)                    |
| Max retries     | 1 (Job レベル。アプリ側でも retry する)                          |
| Service Account | `indeed-report-job@<project>.iam.gserviceaccount.com`            |
| Secrets         | `INDEED_CLIENT_ID`, `INDEED_CLIENT_SECRET` (Secret Manager 経由) |
| Env             | folder ID、version、TZ などの非機密値                            |

Cloud Scheduler は OIDC トークン付きで Job の `:run` API を叩く。
具体的な `gcloud` コマンドは [Issue 6](https://github.com/shota-0712/indeed-api-integration/issues/6) で `docs/runbook.md` にまとめる。

## エラー処理方針

| 失敗箇所              | 挙動                                                                     |
| --------------------- | ------------------------------------------------------------------------ |
| env の不足            | 起動直後に zod エラーで exit 1 (Drive 書き込みなし)                      |
| Indeed API (4xx)      | retry せず、`status: "failed"` の manifest を Drive に保存して exit 1    |
| Indeed API (5xx, 429) | exponential backoff + jitter で retry。上限超過で failed manifest 保存   |
| ポーリング上限超過    | `status: "failed"` で manifest 保存                                      |
| Drive 書き込み失敗    | retry。リトライ尽きたら exit 1 (manifest が書けない場合は二重書きしない) |

## 将来の Phase 2 で着手する範囲

| Issue | 内容                                                       |
| ----- | ---------------------------------------------------------- |
| 4     | Indeed API クライアント (OAuth + submit + poll + download) |
| 5     | Job 結合 (`runDailyReport()`)                              |
| 6     | Cloud Run Job 化、Cloud Scheduler、運用 runbook            |

これらは Indeed の `client_id` / `client_secret` / `employer_id` 入手後に着手する。
入手前にダミー値で実装を始めない (実レスポンス構造とのズレを避けるため)。
