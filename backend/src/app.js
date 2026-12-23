import express from 'express'
import cors from 'cors'
import { config } from './config.js'
import { authRouter } from './routes/auth.js'
import { transactionsRouter } from './routes/transactions.js'
import { discordRouter } from './routes/discord.js'
import { errorHandler } from './middleware/errorHandler.js'

export const createApp = () => {
  const app = express()

  app.use(cors({ origin: config.corsOrigin, credentials: true }))
  app.use(express.json())

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true })
  })

  app.use('/api/auth', authRouter)
  app.use('/api/transactions', transactionsRouter)
  app.use('/api/discord', discordRouter)

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Not found' } })
  })
  app.use(errorHandler)

  return app
}
