# IncomeAndExpenditureManagementSystem

月ごとの収支を管理するアプリケーション。項目ごとに **使用金額** と **回収金額** を記録し、日ごとの収支（回収 − 使用）をカレンダーで確認できます。ユーザーごとにアカウントを分け、Web 画面と Discord のスラッシュコマンドの両方から使えます。

- 項目名は毎回自由に入力できます。よく使う項目を登録しておくと、Web のフォームと Discord の入力候補に、よく使う順で表示されます。
- Discord の記録・カレンダー・サマリーの返信はチャンネルの全員に見えるので、仲間と結果を共有できます。
- **みんなの収支**: 全員または指定したメンバーの記録を合算し、カレンダー、メンバー別ランキング、項目別集計で見られます（Web の「みんなの収支」画面、Discord の `/total`）。
  - 対象になるのは「自分の収支を公開する」をオンにしているユーザーと自分自身です。新規ユーザーは既定でオンで、「みんなの収支」画面でオフにできます。

## 構成

```
Discord ──(/record, /calendar …)──▶ Discord Bot ─┐
                                                   ├─▶ サービス層 ─▶ SQLite
ブラウザ (React) ──(REST + JWT)──▶ Express API ──┘
```

- Bot と API は同じ Node.js プロセスで動き、同じサービス層を通して同じ DB を使います。
- Discord ユーザーと Web アカウントは、Web 画面で発行するワンタイムコード（`/link`）で紐付けます。
- 返信の公開範囲: 記録（/record）・/calendar・/summary・/day・/undo・/total の結果はチャンネルの全員に見えます。/link・/unlink・/item の返信とエラーは、実行した本人にだけ見えます。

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
| `/record item spent recovered [memo] [date]` | 記録する。item は登録済み項目が候補に出るほか、自由入力もできる。date を省略すると今日 |
| `/item add name` / `/item remove name` / `/item list` | よく使う項目を登録、削除、一覧表示する |
| `/calendar [month]` | 月カレンダー（日ごとの収支）をテキストで表示する。使用、回収、収支、回収率と Web へのリンク付き |
| `/summary [month]` | 月の合計と項目別の内訳を表示する |
| `/day [date]` | 指定日の明細を表示する |
| `/undo` | 最後に記録した 1 件を取り消す |
| `/total [month] [user1..user5]` | 公開中の全員の収支を合算して表示する。メンバーを指定すると、その人たちだけを合算する（ランキング、合算カレンダー、回収率付き）。未連携や非公開の人は除外して注記する |

コマンドの定義（`backend/src/discord/commands.js`）を変えたら、`npm run discord:deploy` を再実行してください。

## API

すべて `Authorization: Bearer <JWT>` が必要です（`/auth/register` と `/auth/login` は除く）。データはログインユーザーの分だけが返ります。

| Method | Path | 内容 |
| --- | --- | --- |
| POST | `/api/auth/register` | 登録（パスワードは 8 文字以上） |
| POST | `/api/auth/login` | ログイン |
| GET | `/api/auth/me` | ログイン中のユーザー（`discordLinked`、`shareEnabled` を含む） |
| PATCH | `/api/auth/me` | 設定変更（`{ shareEnabled: boolean }`） |
| GET | `/api/entries?month=YYYY-MM` | 月の記録 |
| GET | `/api/entries/summary?month=YYYY-MM` | 月の合計、日別、項目別 |
| POST / PUT / DELETE | `/api/entries[/:id]` | 登録、更新、削除（`{ item, spent, recovered, memo?, date }`。spent と recovered は 0 以上で、少なくとも一方は 1 以上） |
| GET / POST / DELETE | `/api/items[/:id]` | よく使う項目の一覧（よく使う順）、登録、削除 |
| GET | `/api/shared/users` | 合算に選べるユーザー（公開中の人と自分） |
| GET | `/api/shared/summary?month=YYYY-MM[&users=id1,id2]` | 合算サマリー（users を省略すると全員）。メンバー別、日別、項目別の集計付き |
| GET | `/api/shared/entries?date=YYYY-MM-DD[&users=id1,id2]` | 指定日の記録（誰の記録かを示す userName 付き） |
| POST | `/api/discord/link-code` | 連携コードを発行（有効期限 10 分） |
| DELETE | `/api/discord/link` | 連携を解除 |

## ディレクトリ

```
backend/src/
  app.js / server.js     Express アプリと起動処理（Bot もここで起動）
  db.js                  SQLite スキーマ
  services/              ユーザー、記録、項目のロジック（API と Bot で共有）
  routes/                REST API
  discord/               Bot（commands: 定義 / handlers: 処理 / format: 表示 / deploy: 登録）
src/
  app/                   ルーター、レイアウト、認証ガード
  features/auth          ログイン、登録
  features/entries       カレンダー、記録の入力、集計
  features/items         よく使う項目の管理
  features/shared        みんなの収支（合算表示）
  features/discord       Discord 連携画面
  shared/                API クライアント、共通 UI、定数
```
