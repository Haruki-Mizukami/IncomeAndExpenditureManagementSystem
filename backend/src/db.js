import { DatabaseSync } from 'node:sqlite'
import fs from 'node:fs'
import path from 'node:path'
import { config } from './config.js'

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id              TEXT PRIMARY KEY,
  name            TEXT NOT NULL,
  email           TEXT NOT NULL UNIQUE,
  password_hash   TEXT NOT NULL,
  discord_user_id TEXT UNIQUE,
  -- 1: 他のユーザーが「みんなの収支」で自分の記録を見られる
  share_enabled   INTEGER NOT NULL DEFAULT 1,
  created_at      TEXT NOT NULL
);

-- 収支の記録: 項目ごとの使用金額と回収金額（収支 = 回収 - 使用）
CREATE TABLE IF NOT EXISTS entries (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item       TEXT NOT NULL,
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
  db.exec(SCHEMA)
  migrate(db)
  return db
}

/** 既存 DB に後から追加した列を足す */
const migrate = (db) => {
  const columns = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name)
  if (!columns.includes('share_enabled')) {
    db.exec('ALTER TABLE users ADD COLUMN share_enabled INTEGER NOT NULL DEFAULT 1')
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
