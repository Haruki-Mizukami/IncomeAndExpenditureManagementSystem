import jwt from 'jsonwebtoken'
import { config } from '../config.js'
import { findUserById } from '../services/userService.js'

/**
 * JWT 認証ミドルウェア
 * Authorization: Bearer <token> を検証し、req.user にペイロード (sub, loginId, name) を設定する。
 */
export const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Missing token' } })
  }

  let payload
  try {
    payload = jwt.verify(authHeader.slice('Bearer '.length).trim(), config.jwtSecret)
  } catch {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid token' } })
  }
  const user = typeof payload === 'object' && payload ? findUserById(payload.sub) : null
  if (!user || (payload.sessionVersion ?? 0) !== user.session_version) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Session expired' } })
  }
  req.user = payload
  req.authUser = user
  return next()
}

export const adminMiddleware = (req, res, next) => {
  if (!req.authUser?.is_admin) {
    return res.status(403).json({ error: { code: 'FORBIDDEN', message: 'Administrator access required' } })
  }
  return next()
}

export const createToken = (user) =>
  jwt.sign({ sub: user.id, loginId: user.login_id, name: user.name, sessionVersion: user.session_version }, config.jwtSecret, {
    expiresIn: '7d',
  })
