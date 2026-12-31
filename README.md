# IncomeAndExpenditureManagementSystem

月ごとの収支を管理するアプリケーション。項目ごとに **使用金額** と **回収金額** を記録し、日ごとの収支（回収 − 使用）をカレンダーで確認できます。ユーザーごとにアカウントを分け、Web 画面と Discord のスラッシュコマンドの両方から使えます。

- 項目名は毎回自由に入力できます。よく使う項目を登録しておくと、Web のフォームと Discord の入力候補に、よく使う順で表示されます。
- Discord の記録・カレンダー・サマリーの返信はチャンネルの全員に見えるので、仲間と結果を共有できます。
- **みんなの収支**: 全員または指定したメンバーの記録を合算し、カレンダー、メンバー別ランキング、項目別集計で見られます（Web の「みんなの収支」画面、Discord の `/total`）。
  - 登録している全ユーザーの収支が対象です。公開・非公開を切り替える設定はなく、記録はほかのユーザー全員にも表示されます（登録画面にもその旨を表示しています）。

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

Node.js 22.13 以上が必要です（`node:sqlite` を使うため）。動作確認は Node.js 26 で行っています。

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

データは `backend/data/app.db`（SQLite ファイル）に保存されます。消すと全データが初期化されます。バックアップは `npm run backup` で `backend/backups/` に作れます（サーバーを動かしたままで構いません）。

### ユーザーを招待する

アカウントは招待制です。管理者が ID（半角英小文字・数字・`_`・`-` の 3〜32 文字）を決めて、招待 URL を発行します。

```bash
npm run invite -- taro
```

表示された URL を本人に送ると、本人が名前とパスワードを決めて登録できます。URL は 7 日間有効で、1 回だけ使えます。同じ ID で発行し直すと、前の URL は使えなくなります。URL を知っている人は誰でもその ID で登録できるので、本人だけに届く方法で送ってください。

URL の先頭には `WEB_BASE_URL` が使われます。

### 環境変数

バックエンドの設定は `backend/.env` に書きます。

| 変数 | 既定値 | 内容 |
| --- | --- | --- |
| `PORT` | `3001` | バックエンドのポート（API と、ビルド済みなら Web 画面も） |
| `NODE_ENV` | なし | 本番サーバーでは `production`。このとき `JWT_SECRET` が初期値か 32 文字未満なら起動を止める（それ以外では警告だけ出す） |
| `JWT_SECRET` | `change-me-in-production` | JWT の署名鍵。**本番では必ず 32 文字以上のランダム文字列に変更する** |
| `CORS_ORIGIN` | `http://localhost:5173` | Web を API と別のオリジンで配信する場合の許可オリジン |
| `DB_PATH` | `./data/app.db` | SQLite ファイルのパス（`backend/` からの相対パス） |
| `WEB_DIST_DIR` | `../dist`（リポジトリ直下の `dist/`） | ビルド済み Web 画面の場所。ここに `index.html` があれば、バックエンドが Web 画面も配信する |
| `WEB_BASE_URL` | `http://localhost:5173` | Discord の返信に載せる Web 画面のリンク先。招待 URL にも使う |
| `TZ_NAME` | `Asia/Tokyo` | Discord で日付や月を省略したときの「今日」「今月」を決めるタイムゾーン |
| `DISCORD_TOKEN` / `DISCORD_CLIENT_ID` / `DISCORD_GUILD_ID` | なし | Discord Bot の設定（後述） |

フロントエンドは、API を別のオリジンで動かす場合だけ `VITE_API_BASE_URL`（例: `https://api.example.com/api`）をビルド時に指定します。既定値は `/api` です。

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
| `/undo` | 自分が最後に記録した 1 件を取り消す（Web で記録したものも対象） |
| `/total [month] [user1..user5]` | 全員の収支を合算して表示する。メンバーを指定すると、その人たちだけを合算する（ランキング、合算カレンダー、回収率付き）。Web アカウントと未連携の人は除外して注記する |

`month` は `YYYY-MM`、`date` は `YYYY-MM-DD` で指定します。省略したときは `TZ_NAME`（既定 Asia/Tokyo）基準の今月・今日になります。

コマンドの定義（`backend/src/discord/commands.js`）を変えたら、`npm run discord:deploy` を再実行してください。

## API

すべて `Authorization: Bearer <JWT>` が必要です（`/auth/invite`・`/auth/register`・`/auth/login` は除く）。JWT の有効期限は 7 日です。

`/api/entries` と `/api/items` で扱えるのはログインユーザー自身のデータだけです。`/api/shared` では、ほかの全ユーザーの記録も読み取れます（変更はできません）。

エラーは `{ "error": { "code": "...", "message": "..." } }` の形式で返ります。

| Method | Path | 内容 |
| --- | --- | --- |
| POST | `/api/auth/invite` | 招待の確認（`{ token }`）。招待された ID と有効期限を返す |
| POST | `/api/auth/register` | 招待を使った登録（`{ token, name, password }`。パスワードは 8 文字以上） |
| POST | `/api/auth/login` | ログイン（`{ loginId, password }`） |
| GET | `/api/auth/me` | ログイン中のユーザー（`discordLinked` を含む） |
| GET | `/api/entries?month=YYYY-MM` | 月の記録 |
| GET | `/api/entries/summary?month=YYYY-MM` | 月の合計、日別、項目別 |
| POST / PUT / DELETE | `/api/entries[/:id]` | 登録、更新、削除（`{ item, spent, recovered, memo?, date }`。spent と recovered は 0 以上で、少なくとも一方は 1 以上） |
| GET / POST / DELETE | `/api/items[/:id]` | よく使う項目の一覧（よく使う順）、登録、削除 |
| GET | `/api/shared/users` | 合算に選べるユーザー（登録している全員） |
| GET | `/api/shared/summary?month=YYYY-MM[&users=id1,id2]` | 合算サマリー（users を省略すると全員）。メンバー別、日別、項目別の集計付き |
| GET | `/api/shared/entries?date=YYYY-MM-DD[&users=id1,id2]` | 指定日の記録（誰の記録かを示す userName 付き） |
| POST | `/api/discord/link-code` | 連携コードを発行（有効期限 10 分） |
| DELETE | `/api/discord/link` | 連携を解除 |

## 入力の制限

### CSV の取り込み

カレンダー画面の記録追加フォームの下にある「CSV 取り込み」でファイルを選択し、「取り込む」を押します。
UTF-8（BOM 付きも可）または Shift_JIS（CP932）を選択できます。
ログイン中のユーザー自身の記録として取り込みます。上限は 5 MiB・5,000 データ行です。
不正な行がある場合は行番号付きエラーを表示し、全体を取り込みません。

```csv
日付,店舗コード,店舗,メーカー,機種コード,機種,種別,台番号,投資額,回収額,収支,メモ,稼働時間,時給
2026/12/28,"","","","","","","",7000,28000,21000,"",0.0,0.0
```

| CSV 列 | 対応 |
| --- | --- |
| 日付 | 記録日（`YYYY/MM/DD` または `YYYY-MM-DD`） |
| 機種 | 項目名。空欄なら DB に `NULL` を保存（画面でも名前は表示しない） |
| 投資額 | 使用金額 |
| 回収額 | 回収金額 |
| メモ | メモ |
| その他の列 | 元データとして内部保存し、画面や API の記録レスポンスには出さない |

ヘッダーには上記サンプルの全 14 列が必要です。追加列も内部保存します。
CSV の全列の元の値が同じ行は、同じユーザーの既存 CSV 記録および同一ファイル内で
重複をスキップします（列の並びは問いません）。別ユーザーの記録には影響しません。
手入力・Discord の記録との重複照合はしません。取り込み後に編集しても元データは保持します。
削除した CSV 記録は再取り込みできます。
表示する収支は従来通り「回収額 − 投資額」で計算し、CSV の「収支」は元の値として保存します。
空欄の項目を編集する際は、空欄のまま保存することも項目名を設定することもできます。
通常の新規入力では項目名は引き続き必須です。
CSV の機種名と CSV 記録の編集には通常入力の 30 文字制限を適用せず、省略せず保存します。
通常の新規入力・Discord の入力・「よく使う項目」は引き続き 30 文字までです。
30 文字を超える機種名は「よく使う項目」には登録できません。

API: `POST /api/entries/import`（認証必須、JSON `{ "csv": "CSV の全文" }`）。
結果は `{ "imported": 1, "skipped": 0, "total": 1 }` です。
DB の項目名の NULL 対応と CSV 保存用の列は起動時に自動適用します。

| 対象 | 制限 |
| --- | --- |
| 項目名 | 1〜30 文字 |
| 使用金額・回収金額 | 0〜1,000,000,000 円の整数。少なくとも一方は 1 円以上 |
| メモ | 200 文字まで |
| 登録できる項目 | 1 ユーザー 100 件まで |
| ID | 半角英小文字・数字・`_`・`-` の 3〜32 文字（ログイン時は大文字でも可）。招待制にする前からのユーザーは、登録したメールアドレスが ID になる |
| 招待 URL | 有効期限 7 日、1 回限り |
| パスワード | 8 文字以上 |
| Discord 連携コード | 有効期限 10 分、1 回限り |
| ログインの失敗 | 同じ接続元から同じ ID で 5 回、または ID を問わず 20 回失敗すると、最初の失敗から 15 分間ログインできない（429 `TOO_MANY_ATTEMPTS`）。成功するとその ID の回数は消える。回数はメモリ上で数えるので、サーバーを再起動すると消える |

## 本番サーバーへの配置

Discord Bot は Discord と常時接続している必要があるので、プログラムを常に動かしておける **VPS** などを使ってください（多くの共用レンタルサーバーでは動きません）。
`npm run build` で作った `dist/` があると、バックエンドが Web 画面と API の両方を 1 つのポートで配信します。別の Web サーバーで `dist/` を配信する必要はありません。

以下は Ubuntu の例です。ドメイン（例: `kakeibo.example.com`）の DNS はサーバーの IP に向けておきます。

### 1. Node.js とアプリを用意する

```bash
# Node.js 22.13 以上を入れておく（例: NodeSource や nvm）
git clone <このリポジトリ> /srv/iem
cd /srv/iem
npm ci
npm --prefix backend ci --omit=dev
npm run build                          # dist/ ができる
cp backend/.env.example backend/.env
```

### 2. `backend/.env` を本番用にする

```bash
NODE_ENV=production
JWT_SECRET=<下のコマンドで作った値>
WEB_BASE_URL=https://kakeibo.example.com
DISCORD_TOKEN=<Bot のトークン>
DISCORD_CLIENT_ID=<Application ID>
DISCORD_GUILD_ID=                       # 本番では空にする
```

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

- `NODE_ENV=production` のとき、`JWT_SECRET` が初期値のままか 32 文字未満だとサーバーは起動しません。
- Web と API を同じドメインで配信するので、`CORS_ORIGIN` は変えなくて構いません。
- `.env` にはトークンが入るので、`chmod 600 backend/.env` で他のユーザーから読めないようにします。

### 3. Discord のコマンドを登録する

```bash
npm run discord:deploy
```

`DISCORD_GUILD_ID` が空だと全体向けに登録され、どのサーバーや DM からでも使えます。反映には最大 1 時間ほどかかります。コマンドの定義を変えたときだけ再実行します。

### 4. 常時起動にする（systemd）

`/etc/systemd/system/iem.service`:

```ini
[Unit]
Description=Income and expenditure app
After=network-online.target
Wants=network-online.target

[Service]
WorkingDirectory=/srv/iem/backend
ExecStart=/usr/bin/node src/server.js
Restart=always
User=iem

[Install]
WantedBy=multi-user.target
```

```bash
sudo useradd --system --no-create-home iem
sudo chown -R iem:iem /srv/iem/backend
sudo systemctl enable --now iem
journalctl -u iem -f                   # ログを見る
```

`ExecStart` の node のパスは `which node` で確認してください。`.env` と `data/` は `WorkingDirectory`（`backend/`）からの相対パスで読まれます。

### 5. HTTPS にする（Caddy）

パスワードとログイン情報を送るので HTTPS は必須です。Caddy を使うと証明書の取得と更新が自動で行われます。

`/etc/caddy/Caddyfile`:

```
kakeibo.example.com {
    reverse_proxy localhost:3001
}
```

```bash
sudo systemctl reload caddy
```

### 6. ファイアウォール

外から受け付けるのは SSH と 80・443 番だけにします。3001 番は開けません。

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80,443/tcp
sudo ufw enable
```

### 7. ユーザーを招待する

#### 管理画面を使う

初代管理者には、登録済みユーザーのログイン ID を VPS で指定します。

```bash
cd /srv/iem/backend
sudo -u iem /usr/bin/node src/admin.js miharu
```

Web 画面を再読み込みすると、管理者だけに「管理」タブが表示されます。
管理画面では招待 URL の発行、ユーザーの直接登録、表示名・ログイン ID・
管理者権限の編集、パスワードの再設定ができます。招待から登録したユーザーは
一般ユーザーになるので、必要に応じて登録後に管理者に変更してください。
新しいログイン ID は半角小文字・数字・`_`・`-` の 3〜32 文字です。
以前のメールアドレス形式の ID は変更しなければ継続利用できます。
最後の管理者は降格できません。パスワード変更時はそのユーザーの既存ログインを
すべて無効にします。自分のパスワードを変更した場合は再ログインしてください。

管理 API（`/api/admin/users`、`/api/admin/invites`）は、DB の現在の権限を毎回確認します。
初代管理者は自動で選ばれません。DB の権限・セッション管理用の列は起動時に追加されます。

| Method | Path | 内容（管理者のみ） |
| --- | --- | --- |
| GET | `/api/admin/users` | ユーザー一覧 |
| POST | `/api/admin/users` | 直接登録（`name`, `loginId`, `password`, `isAdmin`） |
| PUT | `/api/admin/users/:id` | 編集（`name`, `loginId`, `isAdmin`、任意の `password`） |
| POST | `/api/admin/invites` | 招待 URL 発行（`loginId`） |

DB ファイルの所有者を変えないよう、サービスと同じユーザーで実行します。

```bash
cd /srv/iem/backend
sudo -u iem node src/invite.js taro
```

### 8. バックアップ

`npm run backup` は、サーバーを動かしたままでも壊れないコピーを `backend/backups/app-日時.db` に作ります（`app.db` を直接コピーすると、書き込み途中の状態になることがあります）。cron で毎日取り、古いものを消す例です（`sudo crontab -u iem -e`）:

```
0 4 * * * cd /srv/iem/backend && /usr/bin/node src/backup.js && find backups -name 'app-*.db' -mtime +30 -delete
```

同じサーバーの中だけだとサーバーごと失ったときに戻せないので、ときどき手元や別の場所にもコピーしてください。戻すときは、サーバーを止めてからバックアップを `backend/data/app.db` に置き換えます。

### 更新するとき

```bash
cd /srv/iem
git pull
npm ci && npm --prefix backend ci --omit=dev
npm run build
sudo systemctl restart iem
```

DB の列追加などは起動時に自動で行われます。招待制に変わる版への更新では `users.email` が `login_id` に変わり、前の版では動かなくなるので、先に `npm run backup` でバックアップを取ってください。既存ユーザーは、登録したメールアドレスを ID としてそのままログインできます。

### 注意

- `JWT_SECRET` を変えると、ログイン中の全ユーザーが再ログインになります。
- ログインの失敗回数の制限は、接続元の IP アドレスごとに数えます。Caddy など同じサーバー上のリバースプロキシを通す場合は、プロキシが付ける `X-Forwarded-For` から本当の接続元を取ります。別のサーバーにあるプロキシや CDN を通す場合は、`backend/src/app.js` の `trust proxy` の設定を合わせてください（合わないと、全員が 1 つの接続元として数えられます）。

## 未対応のこと

- パスワードの再設定、ユーザー名や ID の変更、退会
- Discord サーバーのメンバーに限定した「全員」（今の「全員」は、このアプリに登録している全ユーザーです）

## ディレクトリ

```
backend/src/
  app.js / server.js     Express アプリと起動処理（Bot もここで起動、dist/ があれば Web 画面も配信）
  invite.js              招待 URL の発行（npm run invite）
  backup.js              DB のバックアップ（npm run backup）
  db.js                  SQLite スキーマと、既存 DB への列追加（起動時に自動実行）
  services/              ユーザー、記録、項目、合算のロジック（API と Bot で共有）
  routes/                REST API
  discord/               Bot（commands: 定義 / handlers: 処理 / format: 表示 / deploy: 登録）
backend/test/            バックエンドのテスト（node:test）
src/
  app/                   ルーター、レイアウト、認証ガード
  features/auth          ログイン、招待 URL からの登録
  features/entries       カレンダー、記録の入力、集計
  features/items         よく使う項目の管理
  features/shared        みんなの収支（合算表示）
  features/discord       Discord 連携画面
  shared/                API クライアント、共通 UI、定数（features/shared とは別物）
```
