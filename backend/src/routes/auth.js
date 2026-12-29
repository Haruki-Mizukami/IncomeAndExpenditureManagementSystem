import { Router } from 'express'
import { authMiddleware, createToken } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/errorHandler.js'
import { getInvite, registerWithInvite } from '../services/inviteService.js'
import {
  findUserById,
  toPublicUser,
  verifyCredentials,
} from '../services/userService.js'

export const authRouter = Router()

/** 招待の確認（登録画面で ID を表示するため）。トークンが URL に残らないよう POST で受ける */
authRouter.post(
  '/invite',
  asyncHandler(async (req, res) => {
    res.json(getInvite(req.body?.token))
  }),
)

authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const user = await registerWithInvite(req.body ?? {})
    res.status(201).json({ token: createToken(user), user: toPublicUser(user) })
  }),
)

authRouter.post(
  '/login',
  asyncHandler(async (req, res) => {
    const user = await verifyCredentials(req.body ?? {})
    res.json({ token: createToken(user), user: toPublicUser(user) })
  }),
)

authRouter.get('/me', authMiddleware, (req, res) => {
  const user = findUserById(req.user.sub)
  if (!user) {
    return res.status(404).json({ error: { code: 'USER_NOT_FOUND', message: 'User not found' } })
  }
  return res.json(toPublicUser(user))
})
