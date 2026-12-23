# IncomeAndExpenditureManagementSystem

月ごとの収支を管理するアプリケーション。ユーザーごとにアカウントを分け、Web のカレンダー画面と Discord のスラッシュコマンドの両方から記録・確認できます。

## 構成

```
Discord ──(/expense, /calendar …)──▶ Discord Bot ─┐
                                                   ├─▶ サービス層 ─▶ SQLite
ブラウザ (React) ──(REST + JWT)──▶ Express API ──┘
```

- Bot と API は同じ Node.js プロセスで動き、同じサービス層を通して同じ DB を使います。
- Discord ユーザーと Web アカウントは、Web 画面で発行するワンタイムコード（`/link`）で紐付けます。
- Bot の返信はすべて ephemeral（実行した本人にしか見えない）なので、共有チャンネルで使っても金額は他の人に見えません。

## 技術スタック

- React 18 / TypeScript / Vite / React Router v6 / Zustand / Axios / Tailwind CSS
- Vitest + React Testing Library / ESLint
- Express / JWT / bcrypt (bcryptjs) / discord.js v14
- DB: Node.js 組み込みの `node:sqlite`（ネイティブビルド不要）

Node.js 22.13 以上が必要です（`node:sqlite` を使うため）。

## セットアップ

```bash
npm install
npm --prefix backend install
cp backend/.env.example backend/.env   # JWT_SECRET は必ず変更する
```

### 起動

```bash
npm run dev:server   # API (+ Bot) http://localhost:3001
npm run dev          # Web      http://localhost:5173
```

`DISCORD_TOKEN` が未設定の場合、Bot は起動せず API だけが動きます。

### テスト / 品質チェック

```bash
npm test -- --run    # フロントエンド (Vitest)
npm run test:server  # バックエンド (node:test)
npm run lint
npm run build
```

## Discord Bot の設定

1. [Discord Developer Portal](https://discord.com/developers/applications) で **New Application** を作成する。
2. **Bot** タブで **Reset Token** を押してトークンを取得し、`backend/.env` の `DISCORD_TOKEN` に設定する。
   特権 Intent（Message Content など）は不要です。
3. **General Information** の **Application ID** を `DISCORD_CLIENT_ID` に設定する。
4. **Installation** タブで Install Link を有効にする。
   - **Guild Install**: スコープに `applications.commands` と `bot` を指定する。サーバーに追加して使う場合です。
   - **User Install**（任意）: スコープに `applications.commands` を指定する。自分のアカウントに追加すると、どのサーバーや DM からでも使えます。
5. コマンドを登録する。

   ```bash
   npm run discord:deploy
   ```

   開発中は `DISCORD_GUILD_ID` にテスト用サーバーの ID を入れると、そのサーバーにすぐ反映されます。
   空欄にするとグローバル登録になり、DM でも使えます。
6. `npm run dev:server` で起動し、Web の「Discord 連携」画面でコードを発行して、Discord で `/link code:XXXXXXXX` を実行する。

### コマンド一覧

| コマンド | 内容 |
| --- | --- |
| `/link code` | Web アカウントと連携する |
| `/unlink` | 連携を解除する |
| `/expense amount category [memo] [date]` | 支出を記録する（date を省略すると今日） |
| `/income amount category [memo] [date]` | 収入を記録する |
| `/calendar [month]` | 月カレンダー（日ごとの収支）をテキストで表示する。Web へのリンク付き |
| `/summary [month]` | 月の合計とカテゴリ別の内訳を表示する |
| `/day [date]` | 指定日の明細を表示する |
| `/undo` | 最後に記録した 1 件を取り消す |

コマンドの定義（`backend/src/discord/commands.js`）を変えたら、`npm run discord:deploy` を再実行してください。

## API

すべて `Authorization: Bearer <JWT>` が必要です（`/auth/register` と `/auth/login` は除く）。データはログインユーザーの分だけが返ります。

| Method | Path | 内容 |
| --- | --- | --- |
| POST | `/api/auth/register` | 登録（パスワードは 8 文字以上） |
| POST | `/api/auth/login` | ログイン |
| GET | `/api/auth/me` | ログイン中のユーザー（`discordLinked` を含む） |
| GET | `/api/transactions?month=YYYY-MM` | 月の明細 |
| GET | `/api/transactions/summary?month=YYYY-MM` | 月の合計、日別、カテゴリ別 |
| POST / PUT / DELETE | `/api/transactions[/:id]` | 登録、更新、削除 |
| POST | `/api/discord/link-code` | 連携コードを発行（有効期限 10 分） |
| DELETE | `/api/discord/link` | 連携を解除 |

## ディレクトリ

```
backend/src/
  app.js / server.js     Express アプリと起動処理（Bot もここで起動）
  db.js                  SQLite スキーマ
  services/              ユーザー・収支のロジック（API と Bot で共有）
  routes/                REST API
  discord/               Bot（commands: 定義 / handlers: 処理 / format: 表示 / deploy: 登録）
src/
  app/                   ルーター、レイアウト、認証ガード
  features/auth          ログイン、登録
  features/transactions  カレンダー、収支の入力、集計
  features/discord       Discord 連携画面
  shared/                API クライアント、共通 UI、定数
```

カテゴリは `backend/src/constants/categories.js` と `src/shared/constants/index.ts` の 2 か所で定義しています。変えるときは両方を揃えてください。
