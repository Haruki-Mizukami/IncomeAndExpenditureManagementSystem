import { AppError } from '../utils/errors.js'

/** AppError を { error: { code, message } } 形式のレスポンスに変換する */
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    return res.status(err.status).json({ error: { code: err.code, message: err.message } })
  }
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Invalid JSON body' } })
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: '送信データが大きすぎます。CSV は 5 MiB 以下にしてください' } })
  }
  console.error(err)
  return res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Internal server error' } })
}

/** async ハンドラの例外を errorHandler に渡す（Express 4 用） */
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next)
}
