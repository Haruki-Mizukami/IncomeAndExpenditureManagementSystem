import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.js'
import {
  getCombinedSummary,
  listCombinedEntriesByDate,
  listShareableUsers,
} from '../services/sharedService.js'

/**
 * みんなの収支 API（全員または指定したユーザーの記録を合算して見る）
 *   GET /api/shared/users
 *   GET /api/shared/summary?month=YYYY-MM[&users=id1,id2]   users 省略で全員
 *   GET /api/shared/entries?date=YYYY-MM-DD[&users=id1,id2]
 */
export const sharedRouter = Router()
sharedRouter.use(authMiddleware)

const parseUserIds = (value) =>
  typeof value === 'string' && value.trim() ? value.split(',').map((s) => s.trim()) : []

sharedRouter.get('/users', (req, res) => {
  res.json(listShareableUsers(req.user.sub))
})

sharedRouter.get('/summary', (req, res) => {
  res.json(getCombinedSummary(req.user.sub, req.query.month, parseUserIds(req.query.users)))
})

sharedRouter.get('/entries', (req, res) => {
  res.json(listCombinedEntriesByDate(req.user.sub, req.query.date, parseUserIds(req.query.users)))
})
