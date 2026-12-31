import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'
import { config } from './config.js'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  login_id        TEXT NOT NULL UNIQUE,
  password_hash   TEXT NOT NULL,
  discord_user_id TEXT UNIQUE,
  created_at      TEXT NOT NULL
);

-- 収支の記録: 項目ごとの使用金額と回収金額（収支 = 回収 - 使用）
CREATE TABLE IF NOT EXISTS entries (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item       TEXT,
  spent      INTEGER NOT NULL DEFAULT 0 CHECK (spent >= 0),
  recovered  INTEGER NOT NULL DEFAULT 0 CHECK (recovered >= 0),
  memo       TEXT NOT NULL DEFAULT '',
  date       TEXT NOT NULL,
  source     TEXT NOT NULL DEFAULT 'web',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_entries_user_date ON entries(user_id, date);

-- よく使う項目名（ユーザーごと）。入力候補として出すだけで、記録は自由入力できる
CREATE TABLE IF NOT EXISTS items (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name       TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE (user_id, name)
);

CREATE TABLE IF NOT EXISTS discord_link_codes (
  code       TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL
);

-- 未使用の招待。登録が済むと消える
CREATE TABLE IF NOT EXISTS invites (
  login_id   TEXT PRIMARY KEY,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TEXT NOT NULL
);
`

/**
 * SQLite データベースを開き、スキーマを適用する。
 * Node.js 組み込みの node:sqlite を使うため、ネイティブモジュールのビルドは不要。
 * @param {string} file DB ファイルパス（':memory:' でインメモリ）
 */
export const openDb = (file) => {
  if (file !== ':memory:') {
    fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true })
  }
  const db = new DatabaseSync(file)
  db.exec('PRAGMA foreign_keys = ON;')
  // サーバーと招待の発行コマンドが同時に書き込んでも、すぐ失敗せずに待つ
  db.exec('PRAGMA busy_timeout = 5000;')
  db.exec(SCHEMA)
  migrate(db)
  return db
}

/** 既存 DB を今のスキーマに合わせる */
const migrate = (db) => {
  const columns = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name)
  if (!columns.includes('is_admin')) {
    db.exec('ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0 CHECK (is_admin IN (0, 1))')
  }
  if (!columns.includes('session_version')) {
    db.exec('ALTER TABLE users ADD COLUMN session_version INTEGER NOT NULL DEFAULT 0')
  }
  // 以前の「収支を公開する」設定。今は全員の収支が常に「みんなの収支」に含まれるので使わない
  if (columns.includes('share_enabled')) {
    db.exec('ALTER TABLE users DROP COLUMN share_enabled')
  }
  // 以前はメールアドレスでログインしていた。既存ユーザーはそのメールアドレスを ID として使い続ける
  if (columns.includes('email')) {
    db.exec('ALTER TABLE users RENAME COLUMN email TO login_id')
  }
  const entryColumns = db.prepare('PRAGMA table_info(entries)').all()
  db.exec('BEGIN IMMEDIATE')
  try {
    if (entryColumns.find((column) => column.name === 'item').notnull) {
      // SQLite は既存列の NOT NULL を直接解除できないため、データを維持して作り直す。
      db.exec(`
        CREATE TABLE entries_nullable (
          id TEXT PRIMARY KEY,
          user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          item TEXT,
          spent INTEGER NOT NULL DEFAULT 0 CHECK (spent >= 0),
          recovered INTEGER NOT NULL DEFAULT 0 CHECK (recovered >= 0),
          memo TEXT NOT NULL DEFAULT '',
          date TEXT NOT NULL,
          source TEXT NOT NULL DEFAULT 'web',
          created_at TEXT NOT NULL
        );
        INSERT INTO entries_nullable SELECT id, user_id, item, spent, recovered, memo, date, source, created_at FROM entries;
        DROP TABLE entries;
        ALTER TABLE entries_nullable RENAME TO entries;
        CREATE INDEX idx_entries_user_date ON entries(user_id, date);
      `)
    }
    const currentColumns = db.prepare('PRAGMA table_info(entries)').all().map((column) => column.name)
    if (!currentColumns.includes('csv_metadata')) {
      db.exec('ALTER TABLE entries ADD COLUMN csv_metadata TEXT')
    }
    if (!currentColumns.includes('csv_fingerprint')) {
      db.exec('ALTER TABLE entries ADD COLUMN csv_fingerprint TEXT')
    }
    db.exec('CREATE UNIQUE INDEX IF NOT EXISTS idx_entries_csv ON entries(user_id, csv_fingerprint)')
    db.exec('COMMIT')
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

let instance = null

export const getDb = () => {
  if (!instance) {
    instance = openDb(config.dbPath)
  }
  return instance
}

/** テスト用: 使用する DB インスタンスを差し替える */
export const setDb = (db) => {
  instance = db
}
