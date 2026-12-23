import { Router } from 'express'
import { authMiddleware } from '../middleware/auth.js'
import { createItem, deleteItem, listItems } from '../services/itemService.js'

/**
 * よく使う項目の登録 API
 *   GET    /api/items       よく使う順
 *   POST   /api/items       { name }
 *   DELETE /api/items/:id
 */
export const itemsRouter = Router()
itemsRouter.use(authMiddleware)

itemsRouter.get('/', (req, res) => {
  res.json(listItems(req.user.sub))
})

itemsRouter.post('/', (req, res) => {
  res.status(201).json(createItem(req.user.sub, req.body?.name))
})

itemsRouter.delete('/:id', (req, res) => {
  deleteItem(req.user.sub, req.params.id)
  res.status(204).send()
})
