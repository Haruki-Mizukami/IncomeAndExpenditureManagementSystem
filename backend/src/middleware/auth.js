import jwt from 'jsonwebtoken'
import { config } from '../config.js'

/**
 * JWT 認証ミドルウェア
 * Authorization: Bearer <token> を検証し、req.user にペイロード (sub, loginId, name) を設定する。
 */
export const authMiddleware = (req, res, next) => {
  const authHeader = req.headers.authorization
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Missing token' } })
  }

  try {
    req.user = jwt.verify(authHeader.slice('Bearer '.length).trim(), config.jwtSecret)
    return next()
  } catch {
    return res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid token' } })
  }
}

export const createToken = (user) =>
  jwt.sign({ sub: user.id, loginId: user.login_id, name: user.name }, config.jwtSecret, {
    expiresIn: '7d',
  })
