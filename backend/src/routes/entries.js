import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.js'
import { importCsv } from '../services/csvImportService.js'
import {
  createEntry,
  deleteEntry,
  getMonthlySummary,
  listEntriesByMonth,
  updateEntry,
} from '../services/entryService.js'

/**
 * 収支記録 API（ログインユーザーのデータのみ操作する）
 *   GET    /api/entries?month=YYYY-MM
 *   GET    /api/entries/summary?month=YYYY-MM
 *   POST   /api/entries          { item, spent, recovered, memo?, date }
 *   PUT    /api/entries/:id
 *   DELETE /api/entries/:id
 */
export const entriesRouter = Router()
entriesRouter.use(authMiddleware)

entriesRouter.get('/', (req, res) => {
  res.json(listEntriesByMonth(req.user.sub, req.query.month))
})

entriesRouter.get('/summary', (req, res) => {
  res.json(getMonthlySummary(req.user.sub, req.query.month))
})

entriesRouter.post('/', (req, res) => {
  res.status(201).json(createEntry(req.user.sub, req.body, 'web'))
})

entriesRouter.post('/import', (req, res) => {
  res.json(importCsv(req.user.sub, req.body?.csv))
})

entriesRouter.put('/:id', (req, res) => {
  res.json(updateEntry(req.user.sub, req.params.id, req.body))
})

entriesRouter.delete('/:id', (req, res) => {
  deleteEntry(req.user.sub, req.params.id)
  res.status(204).send()
})
