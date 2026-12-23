import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.js'
import { issueDiscordLinkCode, unlinkDiscord } from '../services/userService.js'

/**
 * Discord 連携 API
 *   POST   /api/discord/link-code  ワンタイムコード発行（Discord で /link <code> を実行）
 *   DELETE /api/discord/link       連携解除
 */
export const discordRouter = Router()
discordRouter.use(authMiddleware)

discordRouter.post('/link-code', (req, res) => {
  res.status(201).json(issueDiscordLinkCode(req.user.sub))
})

discordRouter.delete('/link', (req, res) => {
  unlinkDiscord(req.user.sub)
  res.status(204).send()
})
