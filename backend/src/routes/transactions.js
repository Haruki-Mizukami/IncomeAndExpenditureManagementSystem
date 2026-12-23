import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.js'
import {
  createTransaction,
  deleteTransaction,
  getMonthlySummary,
  listTransactionsByMonth,
  updateTransaction,
} from '../services/transactionService.js'

/**
 * 収支 API（すべてログインユーザーのデータのみ操作する）
 *   GET    /api/transactions?month=YYYY-MM
 *   GET    /api/transactions/summary?month=YYYY-MM
 *   POST   /api/transactions
 *   PUT    /api/transactions/:id
 *   DELETE /api/transactions/:id
 */
export const transactionsRouter = Router()
transactionsRouter.use(authMiddleware)

transactionsRouter.get('/', (req, res) => {
  res.json(listTransactionsByMonth(req.user.sub, req.query.month))
})

transactionsRouter.get('/summary', (req, res) => {
  res.json(getMonthlySummary(req.user.sub, req.query.month))
})

transactionsRouter.post('/', (req, res) => {
  res.status(201).json(createTransaction(req.user.sub, req.body, 'web'))
})

transactionsRouter.put('/:id', (req, res) => {
  res.json(updateTransaction(req.user.sub, req.params.id, req.body))
})

transactionsRouter.delete('/:id', (req, res) => {
  deleteTransaction(req.user.sub, req.params.id)
  res.status(204).send()
})
