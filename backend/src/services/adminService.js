import bcrypt from 'bcryptjs'
import { randomUUID } from 'node:crypto'
import { getDb } from '../db.js'
import { AppError, validationError } from '../utils/errors.js'
import { findUserById, findUserByLoginId, loginIdExistsError, normalizeLoginId, toPublicUser } from './userService.js'

const validateProfile = ({ name, loginId, isAdmin }, existingLoginId) => {
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100) {
    throw validationError('name must be 1-100 characters')
  }
  if (typeof loginId !== 'string' ||
      (normalizeLoginId(loginId) !== existingLoginId && !/^[a-z0-9_-]{3,32}$/.test(normalizeLoginId(loginId)))) {
    throw validationError('login ID must be 3-32 characters of a-z, 0-9, "_" or "-"')
  }
  if (typeof isAdmin !== 'boolean') throw validationError('isAdmin must be a boolean')
}

const validatePassword = (password) => {
  if (typeof password !== 'string' || password.length < 8) {
    throw validationError('password must be at least 8 characters')
  }
}

export const listUsers = () =>
  getDb().prepare('SELECT * FROM users ORDER BY created_at, id').all().map(toPublicUser)

const requireAdmin = (actorId) => {
  if (!findUserById(actorId)?.is_admin) {
    throw new AppError(403, 'FORBIDDEN', 'Administrator access required')
  }
}

export const createManagedUser = async (input, actorId) => {
  validateProfile(input)
  validatePassword(input.password)
  const hash = await bcrypt.hash(input.password, 10)
  requireAdmin(actorId)
  if (findUserByLoginId(input.loginId)) throw loginIdExistsError()
  const id = randomUUID()
  getDb().prepare(
    'INSERT INTO users (id, name, login_id, password_hash, is_admin, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(id, input.name.trim(), normalizeLoginId(input.loginId), hash, Number(input.isAdmin), new Date().toISOString())
  getDb().prepare('DELETE FROM invites WHERE login_id = ?').run(normalizeLoginId(input.loginId))
  return toPublicUser(findUserById(id))
}

export const updateManagedUser = async (id, input, actorId) => {
  validateProfile(input, findUserById(id)?.login_id)
  let passwordHash = null
  if (input.password !== undefined) {
    validatePassword(input.password)
    passwordHash = await bcrypt.hash(input.password, 10)
  }
  const db = getDb()
  // 権限の確認と更新は同一トランザクションで行い、最後の管理者を失わないようにする。
  db.exec('BEGIN IMMEDIATE')
  try {
    requireAdmin(actorId)
    const user = findUserById(id)
    if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found')
    const duplicate = findUserByLoginId(input.loginId)
    if (duplicate && duplicate.id !== id) throw loginIdExistsError()
    if (user.is_admin && !input.isAdmin &&
        db.prepare('SELECT COUNT(*) AS count FROM users WHERE is_admin = 1').get().count === 1) {
      throw new AppError(409, 'LAST_ADMIN', 'The last administrator cannot be demoted')
    }
    db.prepare(
      `UPDATE users SET name = ?, login_id = ?, is_admin = ?,
       password_hash = COALESCE(?, password_hash),
       session_version = session_version + ? WHERE id = ?`,
    ).run(input.name.trim(), normalizeLoginId(input.loginId), Number(input.isAdmin),
      passwordHash, passwordHash ? 1 : 0, id)
    db.prepare('DELETE FROM invites WHERE login_id = ?').run(normalizeLoginId(input.loginId))
    db.exec('COMMIT')
    return toPublicUser(findUserById(id))
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export const promoteAdmin = (loginId) => {
  const user = findUserByLoginId(loginId)
  if (!user) throw new AppError(404, 'NOT_FOUND', 'User not found')
  getDb().prepare('UPDATE users SET is_admin = 1 WHERE id = ?').run(user.id)
  return toPublicUser(findUserById(user.id))
}
