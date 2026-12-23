import bcrypt from 'bcryptjs'
import { randomInt, randomUUID } from 'node:crypto'
import { getDb } from '../db.js'
import { AppError, validationError } from '../utils/errors.js'

const LINK_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // 紛らわしい 0/O/1/I を除外
const LINK_CODE_LENGTH = 8
const LINK_CODE_TTL_MS = 10 * 60 * 1000

/** API レスポンス用にパスワードハッシュ等を除いたユーザー情報 */
export const toPublicUser = (row) => ({
  id: row.id,
  name: row.name,
  email: row.email,
  discordLinked: Boolean(row.discord_user_id),
  shareEnabled: Boolean(row.share_enabled),
  createdAt: row.created_at,
})

export const findUserById = (id) =>
  getDb().prepare('SELECT * FROM users WHERE id = ?').get(id) ?? null

export const findUserByEmail = (email) =>
  getDb().prepare('SELECT * FROM users WHERE email = ?').get(normalizeEmail(email)) ?? null

export const findUserByDiscordId = (discordUserId) =>
  getDb().prepare('SELECT * FROM users WHERE discord_user_id = ?').get(discordUserId) ?? null

const normalizeEmail = (email) => String(email).toLowerCase().trim()

export const createUser = async ({ name, email, password }) => {
  if (!name || !email || !password) {
    throw validationError('name, email, password are required')
  }
  if (String(password).length < 8) {
    throw validationError('password must be at least 8 characters')
  }
  if (findUserByEmail(email)) {
    throw new AppError(409, 'EMAIL_EXISTS', 'Email already exists')
  }

  const row = {
    id: randomUUID(),
    name: String(name).trim(),
    email: normalizeEmail(email),
    password_hash: await bcrypt.hash(String(password), 10),
    created_at: new Date().toISOString(),
  }
  getDb()
    .prepare(
      'INSERT INTO users (id, name, email, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
    )
    .run(row.id, row.name, row.email, row.password_hash, row.created_at)
  return findUserById(row.id)
}

export const verifyCredentials = async ({ email, password }) => {
  if (!email || !password) {
    throw validationError('email and password are required')
  }
  const user = findUserByEmail(email)
  const valid = user && (await bcrypt.compare(String(password), user.password_hash))
  if (!valid) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid credentials')
  }
  return user
}

/**
 * Discord 連携用のワンタイムコードを発行する（有効期限 10 分）。
 * 既存の未使用コードは破棄する。
 */
export const issueDiscordLinkCode = (userId, now = Date.now()) => {
  const db = getDb()
  db.prepare('DELETE FROM discord_link_codes WHERE user_id = ? OR expires_at < ?').run(
    userId,
    new Date(now).toISOString(),
  )

  let code
  do {
    code = Array.from(
      { length: LINK_CODE_LENGTH },
      () => LINK_CODE_ALPHABET[randomInt(LINK_CODE_ALPHABET.length)],
    ).join('')
  } while (db.prepare('SELECT 1 FROM discord_link_codes WHERE code = ?').get(code))

  const expiresAt = new Date(now + LINK_CODE_TTL_MS).toISOString()
  db.prepare('INSERT INTO discord_link_codes (code, user_id, expires_at) VALUES (?, ?, ?)').run(
    code,
    userId,
    expiresAt,
  )
  return { code, expiresAt }
}

/**
 * Discord 側で入力されたコードを検証し、Discord ユーザーとアカウントを紐付ける。
 * @returns 紐付けたユーザー
 */
export const consumeDiscordLinkCode = (rawCode, discordUserId, now = Date.now()) => {
  const db = getDb()
  const code = String(rawCode ?? '').trim().toUpperCase()
  const entry = db
    .prepare('SELECT * FROM discord_link_codes WHERE code = ? AND expires_at >= ?')
    .get(code, new Date(now).toISOString())
  if (!entry) {
    throw new AppError(400, 'INVALID_LINK_CODE', 'Link code is invalid or expired')
  }

  const alreadyLinked = findUserByDiscordId(discordUserId)
  if (alreadyLinked && alreadyLinked.id !== entry.user_id) {
    throw new AppError(409, 'DISCORD_ALREADY_LINKED', 'This Discord account is linked to another user')
  }

  db.prepare('UPDATE users SET discord_user_id = ? WHERE id = ?').run(discordUserId, entry.user_id)
  db.prepare('DELETE FROM discord_link_codes WHERE code = ?').run(code)
  return findUserById(entry.user_id)
}

export const unlinkDiscord = (userId) => {
  getDb().prepare('UPDATE users SET discord_user_id = NULL WHERE id = ?').run(userId)
}

export const unlinkDiscordByDiscordId = (discordUserId) => {
  const result = getDb()
    .prepare('UPDATE users SET discord_user_id = NULL WHERE discord_user_id = ?')
    .run(discordUserId)
  return result.changes > 0
}

/** 「みんなの収支」への公開設定を変更する */
export const setShareEnabled = (userId, shareEnabled) => {
  if (typeof shareEnabled !== 'boolean') {
    throw validationError('shareEnabled must be a boolean')
  }
  getDb().prepare('UPDATE users SET share_enabled = ? WHERE id = ?').run(shareEnabled ? 1 : 0, userId)
  return findUserById(userId)
}
