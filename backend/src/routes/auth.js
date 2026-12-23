import { Router } from 'express'
import { authMiddleware, createToken } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/errorHandler.js'
import {
  createUser,
  findUserById,
  setShareEnabled,
  toPublicUser,
  verifyCredentials,
} from '../services/userService.js'

export const authRouter = Router()

authRouter.post(
  '/register',
  asyncHandler(async (req, res) => {
    const user = await createUser(req.body ?? {})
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

/** 設定変更（現在は shareEnabled のみ） */
authRouter.patch('/me', authMiddleware, (req, res) => {
  res.json(toPublicUser(setShareEnabled(req.user.sub, req.body?.shareEnabled)))
})
