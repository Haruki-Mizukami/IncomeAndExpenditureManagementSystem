import fs from 'node:fs'
import path from 'node:path'
import express from 'express'
import cors from 'cors'
import { config } from './config.js'
import { authRouter } from './routes/auth.js'
import { entriesRouter } from './routes/entries.js'
import { itemsRouter } from './routes/items.js'
import { discordRouter } from './routes/discord.js'
import { sharedRouter } from './routes/shared.js'
import { errorHandler } from './middleware/errorHandler.js'
import { createLoginThrottle } from './middleware/loginThrottle.js'
import { adminRouter } from './routes/admin.js'

/**
 * ビルド済みの Web 画面（dist/）を配信する。
 * ファイル名にハッシュが付く assets/ は長くキャッシュし、index.html は毎回確認させる。
 * 存在しないパスは SPA のルーティングに任せるため index.html を返す。
 */
const serveWeb = (app, distDir) => {
  const indexFile = path.join(distDir, 'index.html')
  if (!fs.existsSync(indexFile)) return false

  app.use('/assets', express.static(path.join(distDir, 'assets'), { immutable: true, maxAge: '1y' }))
  // 古い index.html が参照する消えたファイルに index.html を返すと、JS として読まれて画面が壊れる
  app.use('/assets', (_req, res) => {
    res.sendStatus(404)
  })
  app.use(express.static(distDir, { index: false, maxAge: '1h' }))
  app.get('*', (_req, res) => {
    res.set('Cache-Control', 'no-cache')
    res.sendFile(indexFile)
  })
  return true
}

export const createApp = ({ webDistDir = config.webDistDir, loginThrottle = {} } = {}) => {
  const app = express()
  app.disable('x-powered-by')
  // 同じサーバー上のリバースプロキシ（Caddy など）経由のとき、X-Forwarded-For から本当の接続元を取る
  app.set('trust proxy', 'loopback')

  app.use(cors({ origin: config.corsOrigin, credentials: true }))
  app.use('/api/entries/import', express.json({ limit: '11mb' }))
  app.use(express.json())

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true })
  })

  app.post('/api/auth/login', createLoginThrottle(loginThrottle))
  app.use('/api/auth', authRouter)
  app.use('/api/admin', adminRouter)
  app.use('/api/entries', entriesRouter)
  app.use('/api/items', itemsRouter)
  app.use('/api/discord', discordRouter)
  app.use('/api/shared', sharedRouter)

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } })
  })

  if (webDistDir) serveWeb(app, webDistDir)

  app.use(errorHandler)

  return app
}
