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
  created_at      TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transactions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type       TEXT NOT NULL CHECK (type IN ('income', 'expense')),
  amount     INTEGER NOT NULL CHECK (amount > 0),
  category   TEXT NOT NULL,
  memo       TEXT NOT NULL DEFAULT '',
  date       TEXT NOT NULL,
  source     TEXT NOT NULL DEFAULT 'web',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions(user_id, date);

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
  return db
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
