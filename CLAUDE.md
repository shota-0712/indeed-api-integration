# CLAUDE.md

このファイルはこのリポジトリで作業する LLM / 開発者向けの **実装ルール** をまとめたもの。
PR を投げる前に必ずこの内容との整合を確認すること。

## このリポジトリの位置づけ

Indeed Sponsored Jobs API → CSV → Google Drive 保存までを担う Cloud Run Job。
BigQuery 投入は **別プロジェクトの Drive → BigQuery 連携** が担当する。
責務境界の詳細は [docs/design.md](docs/design.md) を参照。

## 進め方のルール

### Issue 単位で小さく実装する

- Phase / Issue は [docs/issues.md](docs/issues.md) と GitHub Issues で管理する
- 1 PR = 1 Issue を基本とする
- 1 つの Issue に書かれていない作業は **やらない** (越境しない)
- 越境したくなったら新しい Issue を切る

### Indeed 認証情報なしで進められる範囲を守る

- **Phase 1 (Issue 1〜3)** は Indeed の `client_id` / `client_secret` / `employer_id` がなくても完結できる
- **Phase 2 (Issue 4〜6)** は認証情報が揃ってから着手する
- ライブの Indeed API を呼ぶコードを認証情報入手前に書かない (実レスポンスとズレた型を作り込むリスクを避ける)

## コード設計のルール

### 1 ファイル = 1 責務、層を分ける

```
src/
├── index.ts                ← エントリポイント。orchestration を呼ぶだけ
├── config.ts               ← 環境変数の読み込み + zod 検証
├── domain/                 ← I/O なしの純関数。日付・命名・manifest の型と生成
├── utils/                  ← logger / retry / sleep などの汎用ユーティリティ
├── clients/                ← Indeed API クライアント (Issue 4)
├── storage/                ← Google Drive ストレージ (Issue 3)
└── jobs/                   ← orchestration (Indeed → Drive の流れ。Issue 5)
```

- API client、domain logic、job orchestration を **同じファイルに混ぜない**
- domain 層から外部 I/O (HTTP、Drive、ファイル) を呼ばない (テスト容易性のため)
- storage 層 と clients 層 は **インターフェースを export** し、jobs 層は依存性注入で受け取る

### TypeScript strict

- `tsconfig.json` の `strict: true` を必須とする
- `any` を使うのは外部ライブラリの戻り値を **その場で zod parse** する場合のみ
- 不明な値は `unknown` で受けて narrowing する
- `as` キャストを安易に使わない (zod / 型ガードで担保する)

### env は zod で検証する

- `process.env` を直接読まず、`src/config.ts` の `getConfig()` 経由でだけアクセスする
- `getConfig()` の戻り値は読み取り専用の型 (`Readonly<...>` or `as const`)
- 必須 env が不足していたら起動時に zod エラーで明確に落とす

### secret / token をログに出さない

- logger は構造化 JSON 出力 (Cloud Logging 互換)
- `token` / `secret` / `authorization` / `client_secret` を含むキーは **自動でマスク** する
- HTTP リクエストヘッダや Indeed のレスポンスをそのままダンプしない
- ログ出力前に sanitizer を必ず通す

### 再試行は汎用 retry に集約する

- HTTP 4xx は再試行しない (条件は `shouldRetry` で渡す)
- 5xx と 429 は exponential backoff + jitter で再試行
- `MAX_POLL_ATTEMPTS` などの上限を必ず設ける
- ポーリングは `retry` とは別の関数として書く (semantics が違うため)

## 必須コマンド

PR を出す前に **以下 3 つが全て通る** ことを確認する:

```sh
npm run lint          # eslint flat config + prettier
npm run test          # vitest (or 同等のテストランナー)
npm run build         # tsc --noEmit ではなく実際の出力ビルド
```

加えて、Phase 2 移行後は:

```sh
docker build -t indeed-api-integration .
```

がローカルで成功することも確認する。

## テスト方針

- domain 層: 純関数テストでカバレッジ 100%
- utils 層: logger のマスキング、retry の分岐、sleep の動作を網羅
- clients / storage 層: HTTP / Drive クライアントを mock (live 接続テストは書かない)
- jobs 層: clients と storage を mock した結合テスト
- ライブの Indeed API / Google Drive を CI から叩かない

## ドキュメントの位置づけ

| ファイル                    | 内容                                                            |
| --------------------------- | --------------------------------------------------------------- |
| `README.md`                 | 入口。何のプロジェクトか・どう動かすか                          |
| `CLAUDE.md`                 | 本ファイル。実装ルール                                          |
| `docs/design.md`            | アーキテクチャと責務境界                                        |
| `docs/drive-layout.md`      | Drive のフォルダ構成・命名規則                                  |
| `docs/issues.md`            | Issue 1〜6 の進捗と依存関係                                     |
| `docs/setup-drive.md`       | Drive 側のフォルダ・サービスアカウント設定手順 (Issue 3 で作成) |
| `docs/indeed-csv-schema.md` | Indeed が返す CSV のヘッダ仕様 (Issue 4 で作成)                 |
| `docs/runbook.md`           | Cloud Run Job の運用手順 (Issue 6 で作成)                       |

ドキュメントとコードがズレたら **コードを直すかドキュメントを直す**。放置しない。
