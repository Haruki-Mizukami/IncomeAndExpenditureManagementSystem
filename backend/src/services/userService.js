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
  loginId: row.login_id,
  isAdmin: Boolean(row.is_admin),
  discordLinked: Boolean(row.discord_user_id),
  createdAt: row.created_at,
})

export const findUserById = (id) =>
  getDb().prepare('SELECT * FROM users WHERE id = ?').get(id) ?? null

export const findUserByLoginId = (loginId) =>
  getDb().prepare('SELECT * FROM users WHERE login_id = ?').get(normalizeLoginId(loginId)) ?? null

export const findUserByDiscordId = (discordUserId) =>
  getDb().prepare('SELECT * FROM users WHERE discord_user_id = ?').get(discordUserId) ?? null

export const normalizeLoginId = (loginId) => String(loginId).toLowerCase().trim()

export const loginIdExistsError = () =>
  new AppError(409, 'LOGIN_ID_EXISTS', 'Login ID already exists')

export const createUser = async ({ name, loginId, password }) => {
  if (!name || !loginId || !password) {
    throw validationError('name, loginId, password are required')
  }
  if (String(password).length < 8) {
    throw validationError('password must be at least 8 characters')
  }
  const passwordHash = await bcrypt.hash(String(password), 10)
  // 重複の確認から INSERT までに await を挟まない（同時に登録されても 409 で返せる）
  if (findUserByLoginId(loginId)) throw loginIdExistsError()

  const row = {
    id: randomUUID(),
    name: String(name).trim(),
    login_id: normalizeLoginId(loginId),
    password_hash: passwordHash,
    created_at: new Date().toISOString(),
  }
  getDb()
    .prepare(
      'INSERT INTO users (id, name, login_id, password_hash, created_at) VALUES (?, ?, ?, ?, ?)',
    )
    .run(row.id, row.name, row.login_id, row.password_hash, row.created_at)
  return findUserById(row.id)
}

export const verifyCredentials = async ({ loginId, password }) => {
  if (!loginId || !password) {
    throw validationError('loginId and password are required')
  }
  const user = findUserByLoginId(loginId)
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

