import path from 'node:path'
import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

dotenv.config()

export const DEFAULT_JWT_SECRET = 'change-me-in-production'
export const MIN_JWT_SECRET_LENGTH = 32

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export const config = {
  isProduction: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || 3001),
  jwtSecret: process.env.JWT_SECRET || DEFAULT_JWT_SECRET,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  dbPath: process.env.DB_PATH || './data/app.db',
  // `npm run build` の出力先。index.html があればバックエンドが Web 画面も配信する
  webDistDir: process.env.WEB_DIST_DIR
    ? path.resolve(process.env.WEB_DIST_DIR)
    : path.resolve(backendDir, '../dist'),
  webBaseUrl: process.env.WEB_BASE_URL || 'http://localhost:5173',
  timeZone: process.env.TZ_NAME || 'Asia/Tokyo',
  discord: {
    token: process.env.DISCORD_TOKEN || '',
    clientId: process.env.DISCORD_CLIENT_ID || '',
    guildId: process.env.DISCORD_GUILD_ID || '',
  },
}

/**
 * JWT_SECRET の問題点を返す（問題なければ null）。
 * 初期値のままだと、その値を知っている人が誰にでもなりすませる。
 */
export const jwtSecretProblem = (secret) => {
  if (!secret || secret === DEFAULT_JWT_SECRET) {
    return 'JWT_SECRET is not set (the default value is in use)'
  }
  if (secret.length < MIN_JWT_SECRET_LENGTH) {
    return `JWT_SECRET is too short (at least ${MIN_JWT_SECRET_LENGTH} characters)`
  }
  return null
}
