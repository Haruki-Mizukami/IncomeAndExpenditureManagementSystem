/**
 * ログイン失敗の回数制限（メモリ上で数える。サーバーを再起動すると数え直し）。
 *
 * - 同じ接続元から同じログイン IDで maxPerAccount 回失敗すると、そのログイン IDでのログインを止める
 * - 同じ接続元から（ログイン IDを問わず）maxPerIp 回失敗すると、その接続元からのログインを止める
 * - 止める期間は、最初の失敗から windowMs まで。成功するとそのログイン IDの回数は消える
 *
 * ログイン IDだけで数えないのは、他人が失敗を重ねて本人をログインできなくする嫌がらせを防ぐため。
 */
export const LOGIN_THROTTLE_DEFAULTS = {
  maxPerAccount: 5,
  maxPerIp: 20,
  windowMs: 15 * 60 * 1000,
}

const SWEEP_THRESHOLD = 1000

export const createLoginThrottle = (options = {}) => {
  const { maxPerAccount, maxPerIp, windowMs } = { ...LOGIN_THROTTLE_DEFAULTS, ...options }
  const now = options.now ?? Date.now
  /** key -> { count, resetAt } */
  const failures = new Map()

  const current = (key) => {
    const entry = failures.get(key)
    if (entry && entry.resetAt <= now()) {
      failures.delete(key)
      return null
    }
    return entry ?? null
  }

  const sweep = () => {
    if (failures.size < SWEEP_THRESHOLD) return
    const t = now()
    for (const [key, entry] of failures) {
      if (entry.resetAt <= t) failures.delete(key)
    }
  }

  /** 止めている残り時間（ミリ秒）。止めていなければ 0 */
  const blockedFor = (key, max) => {
    const entry = current(key)
    return entry && entry.count >= max ? entry.resetAt - now() : 0
  }

  const recordFailure = (key) => {
    const entry = current(key)
    if (entry) {
      entry.count += 1
    } else {
      sweep()
      failures.set(key, { count: 1, resetAt: now() + windowMs })
    }
  }

  return (req, res, next) => {
    const ip = req.ip ?? 'unknown'
    const loginId = typeof req.body?.loginId === 'string' ? req.body.loginId.trim().toLowerCase() : ''
    const ipKey = `ip:${ip}`
    const accountKey = `account:${ip}:${loginId}`

    const wait = Math.max(blockedFor(ipKey, maxPerIp), blockedFor(accountKey, maxPerAccount))
    if (wait > 0) {
      res.set('Retry-After', String(Math.ceil(wait / 1000)))
      return res.status(429).json({
        error: { code: 'TOO_MANY_ATTEMPTS', message: 'Too many failed login attempts. Try again later.' },
      })
    }

    res.on('finish', () => {
      if (res.statusCode === 401) {
        recordFailure(ipKey)
        recordFailure(accountKey)
      } else if (res.statusCode < 400) {
        failures.delete(accountKey)
      }
    })
    return next()
  }
}
