import { randomUUID } from 'node:crypto'
import { getDb } from '../db.js'
import { notFoundError, validationError } from '../utils/errors.js'
import { isValidDate, isValidMonth } from '../utils/date.js'

const MAX_AMOUNT = 1_000_000_000
export const MAX_ITEM_LENGTH = 30
const MAX_MEMO_LENGTH = 200

export const toEntry = (row) => ({
  id: row.id,
  item: row.item,
  spent: row.spent,
  recovered: row.recovered,
  balance: row.recovered - row.spent,
  memo: row.memo,
  date: row.date,
  source: row.source,
  createdAt: row.created_at,
})

/** 項目名を検証・正規化する */
export const parseItemName = (value, maxLength = MAX_ITEM_LENGTH) => {
  const name = String(value ?? '').trim()
  if (!name) {
    throw validationError('item is required')
  }
  if (name.length > maxLength) {
    throw validationError(`item must be at most ${maxLength} characters`)
  }
  return name
}

const parseAmount = (value, field) => {
  const amount = value === undefined || value === null || value === '' ? 0 : Number(value)
  if (!Number.isInteger(amount) || amount < 0 || amount > MAX_AMOUNT) {
    throw validationError(`${field} must be an integer between 0 and ${MAX_AMOUNT}`)
  }
  return amount
}

/**
 * 入力値を検証・正規化する。不正なら VALIDATION_ERROR を投げる。
 * spent（使用金額）と recovered（回収金額）は 0 以上で、少なくとも一方は 1 以上。
 */
export const parseEntryInput = (input = {}, { allowNullItem = false, allowLongItem = false } = {}) => {
  const item = allowNullItem && input.item === null
    ? null
    : parseItemName(input.item, allowLongItem ? Infinity : MAX_ITEM_LENGTH)
  const spent = parseAmount(input.spent, 'spent')
  const recovered = parseAmount(input.recovered, 'recovered')
  if (spent === 0 && recovered === 0) {
    throw validationError('spent or recovered must be greater than 0')
  }
  const memo = String(input.memo ?? '').trim()
  if (memo.length > MAX_MEMO_LENGTH) {
    throw validationError(`memo must be at most ${MAX_MEMO_LENGTH} chars`)
  }
  if (!isValidDate(input.date)) {
    throw validationError('date must be a valid YYYY-MM-DD')
  }
  return { item, spent, recovered, memo, date: input.date }
}

export const assertMonth = (month) => {
  if (!isValidMonth(month)) throw validationError('month must be YYYY-MM')
}

export const createEntry = (userId, input, source = 'web') => {
  const e = parseEntryInput(input)
  const id = randomUUID()
  getDb()
    .prepare(
      `INSERT INTO entries (id, user_id, item, spent, recovered, memo, date, source, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(id, userId, e.item, e.spent, e.recovered, e.memo, e.date, source, new Date().toISOString())
  return getEntry(userId, id)
}

export const getEntry = (userId, id) => {
  const row = getDb().prepare('SELECT * FROM entries WHERE id = ? AND user_id = ?').get(id, userId)
  if (!row) throw notFoundError('Entry not found')
  return toEntry(row)
}

export const updateEntry = (userId, id, input) => {
  const existing = getEntry(userId, id)
  const e = parseEntryInput(input, {
    allowNullItem: existing.item === null,
    allowLongItem: existing.source === 'csv',
  })
  getDb()
    .prepare(
      `UPDATE entries SET item = ?, spent = ?, recovered = ?, memo = ?, date = ?
       WHERE id = ? AND user_id = ?`,
    )
    .run(e.item, e.spent, e.recovered, e.memo, e.date, id, userId)
  return getEntry(userId, id)
}

export const deleteEntry = (userId, id) => {
  const result = getDb().prepare('DELETE FROM entries WHERE id = ? AND user_id = ?').run(id, userId)
  if (result.changes === 0) throw notFoundError('Entry not found')
}

/** 最後に登録した記録（Discord の /undo 用） */
export const findLatestEntry = (userId) => {
  const row = getDb()
    .prepare('SELECT * FROM entries WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1')
    .get(userId)
  return row ? toEntry(row) : null
}

export const listEntriesByMonth = (userId, month) => {
  assertMonth(month)
  return getDb()
    .prepare('SELECT * FROM entries WHERE user_id = ? AND date LIKE ? ORDER BY date ASC, created_at ASC, rowid ASC')
    .all(userId, `${month}-%`)
    .map(toEntry)
}

export const listEntriesByDate = (userId, date) => {
  if (!isValidDate(date)) throw validationError('date must be a valid YYYY-MM-DD')
  return getDb()
    .prepare('SELECT * FROM entries WHERE user_id = ? AND date = ? ORDER BY created_at ASC, rowid ASC')
    .all(userId, date)
    .map(toEntry)
}

/**
 * 月次サマリー: 合計、日別、項目別の集計
 */
export const getMonthlySummary = (userId, month) => {
  assertMonth(month)
  const db = getDb()
  const pattern = `${month}-%`

  const daily = {}
  let spent = 0
  let recovered = 0
  for (const row of db
    .prepare(
      `SELECT date, SUM(spent) AS spent, SUM(recovered) AS recovered FROM entries
       WHERE user_id = ? AND date LIKE ? GROUP BY date`,
    )
    .all(userId, pattern)) {
    const s = Number(row.spent)
    const r = Number(row.recovered)
    daily[row.date] = { spent: s, recovered: r, balance: r - s }
    spent += s
    recovered += r
  }

  const byItem = db
    .prepare(
      `SELECT item, COUNT(*) AS count, SUM(spent) AS spent, SUM(recovered) AS recovered FROM entries
       WHERE user_id = ? AND date LIKE ? GROUP BY item ORDER BY SUM(spent) DESC, item ASC`,
    )
    .all(userId, pattern)
    .map((row) => ({
      item: row.item,
      count: Number(row.count),
      spent: Number(row.spent),
      recovered: Number(row.recovered),
      balance: Number(row.recovered) - Number(row.spent),
    }))

  return { month, spent, recovered, balance: recovered - spent, daily, byItem }
}
