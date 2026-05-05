# Issue 一覧

このプロジェクトは Issue を 6 つに分割している。
**Phase 1 (Issue 1〜3)** は Indeed 認証情報なしで完結する範囲。
**Phase 2 (Issue 4〜6)** は Indeed の `client_id` / `client_secret` / `employer_id` が揃ってから着手する。

GitHub Issues とラベル (`phase-1`, `phase-2`, `blocked: indeed-credentials`, `type:*`) で管理する。

## 依存関係

```
Issue 1 (設計ドキュメント)
   │
   ▼
Issue 2 (TS基盤) ─────┐
   │                  │
   ▼                  │
Issue 3 (Drive保存) ──┤  ← Phase 1 完了
                      │
                      ▼
              Issue 4 (Indeed API) ─────┐
                      │                  │
                      ▼                  │
              Issue 5 (Job結合) ─────────┤
                      │                  │
                      ▼                  │
              Issue 6 (Cloud Run化)      ← Phase 2 完了
```

## Phase 1 (Indeed 認証情報なしで進められる)

### Issue 1: 設計ドキュメント整備

- 目的: 後続 Issue 担当者が仕様判断に迷わないよう、Drive 保存ルール・責務境界を明文化
- 主成果物: `README.md`, `CLAUDE.md`, `docs/design.md`, `docs/drive-layout.md`, `docs/issues.md` (本ファイル)
- ステータス: **着手中**

### Issue 2: TypeScript 基盤整備

- 目的: Cloud Run Job で動かす TypeScript プロジェクトの土台を作る
- 主成果物: `package.json`, `tsconfig.json`, `eslint.config.js`, `Dockerfile`, `.env.example`, `src/config.ts`, `src/utils/*`, `src/domain/*`, テスト一式
- DoD: `npm run lint` / `npm run test` / `npm run build` / `docker build` が通る
- ステータス: **未着手** (Issue 1 完了後)

### Issue 3: Google Drive 保存処理

- 目的: `IndeedAPI/csv/`, `IndeedAPI/json/` への CSV / manifest 保存 (upsert) を実装
- 主成果物: `src/storage/*`, `docs/setup-drive.md`, mock テスト
- DoD: 同日再実行で fileId が変わらず内容だけ更新される
- ステータス: **未着手** (Issue 2 完了後)

## Phase 2 (Indeed 認証情報が揃ってから着手)

> ⚠️ Phase 2 は **Indeed 認証情報未入手のため未着手** 。
> 以下が揃うまでこのフェーズの実装には入らない:
>
> - `INDEED_CLIENT_ID`
> - `INDEED_CLIENT_SECRET`
> - `INDEED_EMPLOYER_ID`
> - 実際に返ってくる Indeed CSV の完全なヘッダ (1 件のサンプル取得)

### Issue 4: Indeed Sponsored Jobs API 接続

- 目的: OAuth + report submit + poll + CSV download を実装
- 主成果物: `src/clients/indeed*.ts`, `docs/indeed-csv-schema.md` (実 CSV のヘッダ仕様)
- 着手前: 公式ドキュメントで OAuth、エンドポイント、レポートバージョン v8、レート制限を確認
- ステータス: **認証情報待ち**

### Issue 5: Job 全体の結合

- 目的: Issue 2〜4 の成果物を組み合わせて 1 コマンドで日次連携が走る `runDailyReport()` を作る
- 主成果物: `src/jobs/runDailyReport.ts`, 結合テスト
- 失敗時も `status: "failed"` で manifest を Drive に保存する
- ステータス: **認証情報待ち** (Issue 4 完了後)

### Issue 6: Cloud Run Job・運用手順整備

- 目的: 本番運用までの最後の Issue。Cloud Run Job + Cloud Scheduler で日次自動実行
- 主成果物: `Dockerfile` 本番レビュー、`scripts/deploy.sh`, `docs/runbook.md`, `docs/scheduler.md`
- 構成: Service Account + Secret Manager + Artifact Registry + Cloud Run Job + Cloud Scheduler
- ステータス: **認証情報待ち** (Issue 5 完了後)

## 進捗の更新

このファイルと GitHub Issues は乖離させない。
Issue がマージされたら本ファイルのステータスも `**完了**` に更新する。
