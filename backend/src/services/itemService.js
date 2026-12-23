import { randomUUID } from 'node:crypto'
import { getDb } from '../db.js'
import { AppError, notFoundError } from '../utils/errors.js'
import { parseItemName } from './entryService.js'

const MAX_ITEMS_PER_USER = 100

const toItem = (row) => ({
  id: row.id,
  name: row.name,
  useCount: Number(row.use_count ?? 0),
  createdAt: row.created_at,
})

/**
 * 登録済み項目の一覧。よく使う（記録件数の多い）順。
 */
export const listItems = (userId) =>
  getDb()
    .prepare(
      `SELECT i.*, (SELECT COUNT(*) FROM entries e WHERE e.user_id = i.user_id AND e.item = i.name) AS use_count
       FROM items i WHERE i.user_id = ? ORDER BY use_count DESC, i.name ASC`,
    )
    .all(userId)
    .map(toItem)

export const createItem = (userId, rawName) => {
  const name = parseItemName(rawName)
  const db = getDb()
  if (db.prepare('SELECT 1 FROM items WHERE user_id = ? AND name = ?').get(userId, name)) {
    throw new AppError(409, 'ITEM_EXISTS', 'Item already exists')
  }
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM items WHERE user_id = ?').get(userId)
  if (Number(count) >= MAX_ITEMS_PER_USER) {
    throw new AppError(400, 'TOO_MANY_ITEMS', `You can register up to ${MAX_ITEMS_PER_USER} items`)
  }
  const id = randomUUID()
  db.prepare('INSERT INTO items (id, user_id, name, created_at) VALUES (?, ?, ?, ?)').run(
    id,
    userId,
    name,
    new Date().toISOString(),
  )
  return listItems(userId).find((i) => i.id === id)
}

/** 登録を消すだけで、過去の記録はそのまま残る */
export const deleteItem = (userId, id) => {
  const result = getDb().prepare('DELETE FROM items WHERE id = ? AND user_id = ?').run(id, userId)
  if (result.changes === 0) throw notFoundError('Item not found')
}

export const deleteItemByName = (userId, rawName) => {
  const name = parseItemName(rawName)
  const result = getDb().prepare('DELETE FROM items WHERE user_id = ? AND name = ?').run(userId, name)
  if (result.changes === 0) throw notFoundError('Item not found')
}
