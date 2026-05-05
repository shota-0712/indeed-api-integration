# Drive レイアウト仕様

このドキュメントは Google Drive 側の **絶対ルール** を定義する。
コード実装 (Issue 3) はこの仕様に従う。仕様変更が必要なときはまずこのドキュメントを更新してから実装を変える。

## フォルダ構成

```
IndeedAPI/                 ← 親フォルダ。folder ID を GOOGLE_DRIVE_ROOT_FOLDER_ID に登録
├── csv/                   ← CSV 専用 (env: GOOGLE_DRIVE_CSV_FOLDER_NAME, 既定 "csv")
│   ├── indeed_sponsored_jobs_20260504_v8.csv
│   ├── indeed_sponsored_jobs_20260505_v8.csv
│   └── indeed_sponsored_jobs_20260506_v8.csv
└── json/                  ← manifest 専用 (env: GOOGLE_DRIVE_JSON_FOLDER_NAME, 既定 "json")
    ├── manifest_20260504_v8.json
    ├── manifest_20260505_v8.json
    └── manifest_20260506_v8.json
```

### 仕様上のルール

1. **親フォルダは事前作成**。`IndeedAPI` は人手で作り、folder ID を env に登録する。
2. **`csv/` と `json/` はアプリが作る**。存在チェックして無ければ作成、あれば再利用。
3. **日付フォルダは作らない**。`csv/2026/05/04/...` のようなネストは禁止。
4. **CSV と JSON を同じフォルダに混ぜない**。種類別に別フォルダを必ず分ける。
5. **追加のファイル種別を増やすときは新フォルダ**を作る (例: 失敗ログ専用にしたい場合は `errors/` を新設)。

## ファイル命名規則

| 種類 | パターン                                               | 例                                      |
| ---- | ------------------------------------------------------ | --------------------------------------- |
| CSV  | `indeed_sponsored_jobs_YYYYMMDD_v{REPORT_VERSION}.csv` | `indeed_sponsored_jobs_20260505_v8.csv` |
| JSON | `manifest_YYYYMMDD_v{REPORT_VERSION}.json`             | `manifest_20260505_v8.json`             |

- `YYYYMMDD` はレポート対象日 (JST)
- `REPORT_VERSION` は env (`REPORT_VERSION`) の値。既定 `8`
- アンダースコア区切り、小文字
- ファイル名生成は `src/domain/reportFileName.ts` に集約 (Issue 2)。文字列を直接組み立てない

## 上書き (upsert) ルール

同じ日付で再実行された場合、**ファイル名は同一・fileId も同一のまま中身だけ更新** される。

| 状態               | 振る舞い                                    |
| ------------------ | ------------------------------------------- |
| 同名ファイルが既存 | `files.update` で メディア差し替え (上書き) |
| 同名ファイルなし   | `files.create` で新規作成                   |

これにより:

- Drive 上に同名で複数ファイルが作られない
- BigQuery 連携が「その日のファイル」を一意に識別できる
- 再実行が安全 (副作用が冪等)

## 日付フォルダを作らない理由

候補としては以下のような構造もあり得るが、**いずれも採用しない** :

```
IndeedAPI/csv/2026/05/04/indeed_sponsored_jobs_20260504_v8.csv   ← NG
IndeedAPI/csv/20260504/indeed_sponsored_jobs_20260504_v8.csv     ← NG
```

採用しない理由:

1. **既存の Drive → BigQuery 連携の設定**: 連携側は単一フォルダを監視する作りになっている。日付ネストを入れると連携側の設定変更が必要になり、責務境界を越える。
2. **ファイル名に日付を含む**: 命名規則だけで日付が一意に判別できるため、ネストでの分類は冗長。
3. **upsert の単純化**: フォルダパス解決のたびに月・日のフォルダを作る手数とエッジケース (タイムゾーンずれ等) を避けられる。
4. **目視の運用性**: 1 フォルダに過去ファイルが並ぶ方が、欠損日の発見・差分確認・障害対応が早い。

## CSV と JSON を分ける理由

1. **Drive → BigQuery 連携 (既存) は CSV だけを取り込む**。manifest JSON が同じフォルダにいると取り込み対象を絞り込む追加設定が必要になる。フォルダ分離でこれを構造的に解決する。
2. **MIME / 拡張子に依存した取り違えを防ぐ**。1 フォルダに混在させてフィルタリングに頼ると、将来別フォーマットを追加したときに連携設定が壊れやすい。
3. **権限や保存期間を将来別建てにできる**。CSV と manifest で別ライフサイクル (例: manifest だけ長期保管) にしたくなった場合に、フォルダレベルで設定できる。

## 認証と権限

- ローカル: `GOOGLE_APPLICATION_CREDENTIALS` にサービスアカウント JSON のパスを設定
- Cloud Run Job: Job のランタイム SA が ADC で透過に使われる
- スコープ: `https://www.googleapis.com/auth/drive.file`
- `drive.file` スコープでは **アプリが作成したファイル** または **明示的に共有されたファイル** のみ操作できる
- そのため **`IndeedAPI` フォルダを使う SA に「編集者」として共有** しておく必要がある (詳細手順は Issue 3 の `docs/setup-drive.md`)
- サブフォルダ (`csv/`, `json/`) はアプリが作成するためスコープ内に入る

## 共有ドライブを使う場合の注意 (将来検討)

現時点ではマイドライブ前提で進める。将来共有ドライブ (Shared Drive) 配下に置く場合:

- API 呼び出しに `supportsAllDrives: true`、`includeItemsFromAllDrives: true` が必要
- `corpora: 'drive'` + `driveId` の指定が必要なケースがある
- スコープによっては `drive` (full) が必要になる場合あり

実施するときは [docs/drive-layout.md](drive-layout.md) を更新して仕様変更を明示する。
