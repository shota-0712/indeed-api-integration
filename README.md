# indeed-api-integration

Indeed Sponsored Jobs API から日次広告レポート CSV を取得し、Google Drive の所定フォルダに保存する連携バッチ。
保存された CSV は **既存の Drive → BigQuery 連携** によって BigQuery に取り込まれる。

> ⚠️ **現在の進捗**: 設計ドキュメントと TypeScript 基盤の整備フェーズ。
> Indeed API のライブ接続は **Indeed 認証情報 (`client_id` / `client_secret` / `employer_id`) を入手するまで未着手** 。
> 詳細は [docs/issues.md](docs/issues.md) を参照。

## 最終的なデータ連携の流れ

```
Cloud Scheduler (cron, JST)
   │
   ▼
Cloud Run Job (このリポジトリ)
   │
   ├── Indeed Sponsored Jobs API ────► CSVレポート取得
   │
   └── Google Drive (IndeedAPI/csv, IndeedAPI/json) ◄── CSV + manifest 保存
                       │
                       ▼
            既存 Drive → BigQuery 連携
                       │
                       ▼
                  BigQuery テーブル
```

このプロジェクトの主責務は **「Indeed → CSV → Drive 保存」** まで。
BigQuery 投入は別プロジェクトの既存連携が担当する。詳しくは [docs/design.md](docs/design.md)。

## Drive 保存ルール

```
IndeedAPI/                 ← GOOGLE_DRIVE_ROOT_FOLDER_ID
├── csv/
│   ├── indeed_sponsored_jobs_20260504_v8.csv
│   ├── indeed_sponsored_jobs_20260505_v8.csv
│   └── indeed_sponsored_jobs_20260506_v8.csv
└── json/
    ├── manifest_20260504_v8.json
    ├── manifest_20260505_v8.json
    └── manifest_20260506_v8.json
```

- CSV と manifest JSON は **必ず別フォルダ**(`csv/` と `json/`)に保存する
- `csv/` `json/` 配下に **日付フォルダは作らない**(理由は [docs/drive-layout.md](docs/drive-layout.md))
- ファイル命名は `YYYYMMDD` (JST) と `_v{REPORT_VERSION}` を必ず含める
- 同名ファイルが既存なら **上書き**、なければ新規作成 (= upsert)

## 必要な環境変数

実値ゼロのテンプレートは `.env.example` に置く (Issue 2 で作成)。

| 変数名                          | 用途                                             |
| ------------------------------- | ------------------------------------------------ |
| `INDEED_CLIENT_ID`              | Indeed OAuth クライアントID                      |
| `INDEED_CLIENT_SECRET`          | Indeed OAuth クライアントシークレット            |
| `INDEED_EMPLOYER_ID`            | Indeed の employer 識別子                        |
| `GOOGLE_DRIVE_ROOT_FOLDER_ID`   | `IndeedAPI` フォルダの folder ID                 |
| `GOOGLE_DRIVE_CSV_FOLDER_NAME`  | 既定 `csv`                                       |
| `GOOGLE_DRIVE_JSON_FOLDER_NAME` | 既定 `json`                                      |
| `TIMEZONE`                      | 既定 `Asia/Tokyo` (レポート対象日の解釈に使用)   |
| `REPORT_VERSION`                | 既定 `8` (ファイル名と Indeed API の version)    |
| `MAX_POLL_ATTEMPTS`             | レポート生成完了までのポーリング上限 (既定 `20`) |
| `POLL_INITIAL_DELAY_MS`         | ポーリング初期待機 ms (既定 `5000`)              |
| `POLL_MAX_DELAY_MS`             | ポーリング最大待機 ms (既定 `60000`)             |

Indeed の認証情報は Cloud Run Job 環境では **Secret Manager** 経由で注入する想定 (Issue 6)。

## 開発 Issue 一覧

| #   | タイトル                       | フェーズ | ステータス       |
| --- | ------------------------------ | -------- | ---------------- |
| 1   | 設計ドキュメント整備           | Phase 1  | 着手中           |
| 2   | TypeScript 基盤整備            | Phase 1  | 未着手           |
| 3   | Google Drive 保存処理          | Phase 1  | 未着手           |
| 4   | Indeed Sponsored Jobs API 接続 | Phase 2  | **認証情報待ち** |
| 5   | Job 全体の結合                 | Phase 2  | **認証情報待ち** |
| 6   | Cloud Run Job 化・運用手順整備 | Phase 2  | **認証情報待ち** |

詳細は [docs/issues.md](docs/issues.md) と GitHub Issues を参照。

## ローカル実行方針

Issue 2 で TypeScript 基盤を整備した後、以下で動かせる前提で設計する:

```sh
cp .env.example .env       # 認証情報・folder ID を埋める
npm install
npm run lint
npm run test
npm run build
npm start                  # Issue 5 完了後にライブ実行可能
```

ローカルから Drive を叩く際は `GOOGLE_APPLICATION_CREDENTIALS` にサービスアカウントの JSON パスを設定する。
事前に Drive 上の `IndeedAPI` フォルダをそのサービスアカウントに **編集者** として共有しておくこと (詳細は Issue 3 の `docs/setup-drive.md`)。

## Cloud Run Job での実行方針

- コンテナビルド: `Dockerfile` (multi-stage)
- 配置先: GCP Artifact Registry
- 実行: Cloud Run Job (timeout 30 分目安)
- トリガ: Cloud Scheduler (JST 日次 cron)
- 認証情報: Secret Manager から env として注入
- ランタイム SA に Drive `IndeedAPI` フォルダの編集権限を付与
- 詳細手順は Issue 6 の `docs/runbook.md` で整備予定

## ドキュメント

- [docs/design.md](docs/design.md) — 全体アーキテクチャと責務境界
- [docs/drive-layout.md](docs/drive-layout.md) — Drive フォルダ構成と命名規則の仕様
- [docs/issues.md](docs/issues.md) — Issue 1〜6 の概要と依存関係
- [CLAUDE.md](CLAUDE.md) — このリポジトリでの実装ルール (LLM / 開発者向け)
