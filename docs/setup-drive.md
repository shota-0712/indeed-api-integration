# Google Drive セットアップ手順

Cloud Run Job が CSV と manifest JSON を保存する Drive 環境を構築する手順。

## 前提条件

- Google Cloud プロジェクトが作成済みであること
- Google Drive API が有効化済みであること (`gcloud services enable drive.googleapis.com`)
- Cloud Run Job 用のサービスアカウントが作成済みであること

## 1. Drive 上に `IndeedAPI` フォルダを手動作成する

1. Google Drive (<https://drive.google.com>) を開く
2. 「新規」→「フォルダ」で名前を `IndeedAPI` として作成する
3. `csv/`・`json/` サブフォルダはアプリ起動時に自動作成されるため **手動では作らない**

## 2. フォルダ ID を取得する

1. 作成した `IndeedAPI` フォルダをブラウザで開く
2. URL の末尾のパスが Folder ID:
   ```
   https://drive.google.com/drive/folders/<FOLDER_ID_HERE>
   ```
3. この値を後述の環境変数 `GOOGLE_DRIVE_ROOT_FOLDER_ID` に設定する

## 3. サービスアカウントにフォルダを共有する

このアプリが使用する Drive スコープは `drive.file`。このスコープは **アプリが作成したファイル** または **明示的に共有されたファイル** のみ操作できる。そのため `IndeedAPI` フォルダをサービスアカウントに共有する必要がある。

1. `IndeedAPI` フォルダを右クリック →「共有」
2. 「ユーザーやグループを追加」にサービスアカウントのメールアドレスを入力する
   - 形式例: `indeed-job@my-gcp-project.iam.gserviceaccount.com`
3. 権限を **「編集者」** に設定して「送信」

> **注意**: `drive.file` スコープに対応するためにはフォルダレベルの共有が必須。`IndeedAPI` フォルダが共有されていれば、その配下のサブフォルダ・ファイルもスコープ内に入る。

## 4. 環境変数を設定する

### `.env` (ローカル開発用)

`.env.example` をコピーして編集:

```bash
cp .env.example .env
```

```dotenv
GOOGLE_DRIVE_ROOT_FOLDER_ID=<上記で取得したフォルダ ID>
GOOGLE_DRIVE_CSV_FOLDER_NAME=csv   # 任意。既定値 "csv"
GOOGLE_DRIVE_JSON_FOLDER_NAME=json  # 任意。既定値 "json"
```

### Cloud Run Job

Cloud Run Job の環境変数に `GOOGLE_DRIVE_ROOT_FOLDER_ID` を追加する:

```bash
gcloud run jobs update indeed-api-integration \
  --update-env-vars GOOGLE_DRIVE_ROOT_FOLDER_ID=<FOLDER_ID>
```

## 5. ローカル実行時の認証設定

ローカルでは [Application Default Credentials (ADC)](https://cloud.google.com/docs/authentication/application-default-credentials) を使う。

### サービスアカウントキー JSON を使う場合

```bash
export GOOGLE_APPLICATION_CREDENTIALS=/path/to/service-account-key.json
```

### ユーザー認証 (gcloud) を使う場合

```bash
gcloud auth application-default login
```

> Cloud Run Job 上ではランタイムのサービスアカウントが ADC として自動的に使われるため、コード側の分岐は不要。

## 6. `drive.file` スコープの制約まとめ

| 操作対象 | 可否 |
|---|---|
| アプリが作成したファイル・フォルダ | ○ |
| アプリに明示的に共有されたファイル・フォルダ | ○ |
| 上記以外のファイル (他のアプリ作成・他ユーザー所有) | ✗ |

`IndeedAPI` フォルダをサービスアカウントに「編集者」共有することで、その配下に作成するサブフォルダ (`csv/`、`json/`) とファイルはすべてスコープ内になる。`drive` (フル) スコープは不要。
