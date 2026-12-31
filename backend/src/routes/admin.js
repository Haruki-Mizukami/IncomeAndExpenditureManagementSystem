import { Router } from 'express'
import { authMiddleware, adminMiddleware } from '../middleware/auth.js'
import { asyncHandler } from '../middleware/errorHandler.js'
import { createManagedUser, listUsers, updateManagedUser } from '../services/adminService.js'
import { createInvite } from '../services/inviteService.js'
import { config } from '../config.js'

export const adminRouter = Router()
adminRouter.use(authMiddleware, adminMiddleware)
adminRouter.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store')
  next()
})
adminRouter.get('/users', (_req, res) => res.json(listUsers()))
adminRouter.post('/users', asyncHandler(async (req, res) => {
  res.status(201).json(await createManagedUser(req.body ?? {}, req.authUser.id))
}))
adminRouter.put('/users/:id', asyncHandler(async (req, res) => {
  res.json(await updateManagedUser(req.params.id, req.body ?? {}, req.authUser.id))
}))
adminRouter.post('/invites', asyncHandler(async (req, res) => {
  const invite = createInvite(req.body?.loginId)
  res.status(201).json({
    ...invite,
    url: `${config.webBaseUrl.replace(/\/+$/, '')}/register#${invite.token}`,
  })
}))
