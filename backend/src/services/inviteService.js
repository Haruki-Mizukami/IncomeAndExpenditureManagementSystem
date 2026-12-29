import { createHash, randomBytes } from 'node:crypto'
import { getDb } from '../db.js'
import { AppError, validationError } from '../utils/errors.js'
import { createUser, findUserByLoginId, loginIdExistsError, normalizeLoginId } from './userService.js'

export const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000
const LOGIN_ID_PATTERN = /^[a-z0-9_-]{3,32}$/

/** DB が漏れても招待を使われないよう、トークンはハッシュだけを保存する */
const hashToken = (token) => createHash('sha256').update(String(token ?? '')).digest('hex')

/**
 * ログイン ID を決めて招待を発行する。同じ ID の未使用の招待は無効になる。
 * @returns トークンはここでしか得られない
 */
export const createInvite = (rawLoginId, now = Date.now()) => {
  const loginId = normalizeLoginId(rawLoginId ?? '')
  if (!LOGIN_ID_PATTERN.test(loginId)) {
    throw validationError('login ID must be 3-32 characters of a-z, 0-9, "_" or "-"')
  }
  if (findUserByLoginId(loginId)) throw loginIdExistsError()

  const token = randomBytes(32).toString('base64url')
  const expiresAt = new Date(now + INVITE_TTL_MS).toISOString()
  const db = getDb()
  db.prepare('DELETE FROM invites WHERE expires_at < ?').run(new Date(now).toISOString())
  db.prepare(
    `INSERT INTO invites (login_id, token_hash, expires_at) VALUES (?, ?, ?)
     ON CONFLICT (login_id) DO UPDATE SET token_hash = excluded.token_hash, expires_at = excluded.expires_at`,
  ).run(loginId, hashToken(token), expiresAt)
  return { token, loginId, expiresAt }
}

/** 有効な招待を返す。使用済み・期限切れ・存在しない場合はエラー */
export const getInvite = (token, now = Date.now()) => {
  const row = getDb()
    .prepare('SELECT login_id, expires_at FROM invites WHERE token_hash = ? AND expires_at >= ?')
    .get(hashToken(token), new Date(now).toISOString())
  if (!row) throw new AppError(400, 'INVALID_INVITE', 'Invite is invalid or expired')
  return { loginId: row.login_id, expiresAt: row.expires_at }
}

/** 招待を使ってアカウントを作る。ログイン ID は招待で決まったものを使う */
export const registerWithInvite = async ({ token, name, password }) => {
  const { loginId } = getInvite(token)
  const user = await createUser({ loginId, name, password })
  getDb().prepare('DELETE FROM invites WHERE login_id = ?').run(loginId)
  return user
}
