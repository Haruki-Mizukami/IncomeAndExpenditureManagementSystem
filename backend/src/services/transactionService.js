import { randomUUID } from 'node:crypto'
import { getDb } from '../db.js'
import { notFoundError, validationError } from '../utils/errors.js'
import { isValidDate, isValidMonth } from '../utils/date.js'

export const TRANSACTION_TYPES = ['income', 'expense']
const MAX_AMOUNT = 1_000_000_000
const MAX_CATEGORY_LENGTH = 30
const MAX_MEMO_LENGTH = 200

const toTransaction = (row) => ({
  id: row.id,
  type: row.type,
  amount: row.amount,
  category: row.category,
  memo: row.memo,
  date: row.date,
  source: row.source,
  createdAt: row.created_at,
})

/**
 * 入力値を検証・正規化する。不正なら VALIDATION_ERROR を投げる。
 */
export const parseTransactionInput = (input = {}) => {
  const { type, amount, category, memo = '', date } = input

  if (!TRANSACTION_TYPES.includes(type)) {
    throw validationError('type must be "income" or "expense"')
  }
  const numericAmount = Number(amount)
  if (!Number.isInteger(numericAmount) || numericAmount <= 0 || numericAmount > MAX_AMOUNT) {
    throw validationError(`amount must be an integer between 1 and ${MAX_AMOUNT}`)
  }
  const trimmedCategory = String(category ?? '').trim()
  if (!trimmedCategory || trimmedCategory.length > MAX_CATEGORY_LENGTH) {
    throw validationError(`category is required (max ${MAX_CATEGORY_LENGTH} chars)`)
  }
  const trimmedMemo = String(memo ?? '').trim()
  if (trimmedMemo.length > MAX_MEMO_LENGTH) {
    throw validationError(`memo must be at most ${MAX_MEMO_LENGTH} chars`)
  }
  if (!isValidDate(date)) {
    throw validationError('date must be a valid YYYY-MM-DD')
  }

  return { type, amount: numericAmount, category: trimmedCategory, memo: trimmedMemo, date }
}

const assertMonth = (month) => {
  if (!isValidMonth(month)) {
    throw validationError('month must be YYYY-MM')
  }
}

export const createTransaction = (userId, input, source = 'web') => {
  const tx = parseTransactionInput(input)
  const id = randomUUID()
  getDb()
    .prepare(
      `INSERT INTO transactions (id, user_id, type, amount, category, memo, date, source, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(id, userId, tx.type, tx.amount, tx.category, tx.memo, tx.date, source, new Date().toISOString())
  return getTransaction(userId, id)
}

export const getTransaction = (userId, id) => {
  const row = getDb()
    .prepare('SELECT * FROM transactions WHERE id = ? AND user_id = ?')
    .get(id, userId)
  if (!row) throw notFoundError('Transaction not found')
  return toTransaction(row)
}

export const updateTransaction = (userId, id, input) => {
  getTransaction(userId, id) // 所有者チェック
  const tx = parseTransactionInput(input)
  getDb()
    .prepare(
      `UPDATE transactions SET type = ?, amount = ?, category = ?, memo = ?, date = ?
       WHERE id = ? AND user_id = ?`,
    )
    .run(tx.type, tx.amount, tx.category, tx.memo, tx.date, id, userId)
  return getTransaction(userId, id)
}

export const deleteTransaction = (userId, id) => {
  const result = getDb()
    .prepare('DELETE FROM transactions WHERE id = ? AND user_id = ?')
    .run(id, userId)
  if (result.changes === 0) throw notFoundError('Transaction not found')
}

/** 指定ユーザーが最後に登録した取引（Discord の /undo 用） */
export const findLatestTransaction = (userId) => {
  const row = getDb()
    .prepare('SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1')
    .get(userId)
  return row ? toTransaction(row) : null
}

export const listTransactionsByMonth = (userId, month) => {
  assertMonth(month)
  return getDb()
    .prepare(
      `SELECT * FROM transactions WHERE user_id = ? AND date LIKE ?
       ORDER BY date ASC, created_at ASC`,
    )
    .all(userId, `${month}-%`)
    .map(toTransaction)
}

export const listTransactionsByDate = (userId, date) => {
  if (!isValidDate(date)) throw validationError('date must be a valid YYYY-MM-DD')
  return getDb()
    .prepare('SELECT * FROM transactions WHERE user_id = ? AND date = ? ORDER BY created_at ASC')
    .all(userId, date)
    .map(toTransaction)
}

/**
 * 月次サマリー: 合計、日別、カテゴリ別の集計
 */
export const getMonthlySummary = (userId, month) => {
  assertMonth(month)
  const db = getDb()
  const pattern = `${month}-%`

  const dailyRows = db
    .prepare(
      `SELECT date, type, SUM(amount) AS total FROM transactions
       WHERE user_id = ? AND date LIKE ? GROUP BY date, type`,
    )
    .all(userId, pattern)

  const daily = {}
  let income = 0
  let expense = 0
  for (const row of dailyRows) {
    const total = Number(row.total)
    daily[row.date] ??= { income: 0, expense: 0 }
    daily[row.date][row.type] = total
    if (row.type === 'income') income += total
    else expense += total
  }

  const byCategory = db
    .prepare(
      `SELECT type, category, SUM(amount) AS total FROM transactions
       WHERE user_id = ? AND date LIKE ? GROUP BY type, category ORDER BY total DESC`,
    )
    .all(userId, pattern)
    .map((row) => ({ type: row.type, category: row.category, total: Number(row.total) }))

  return { month, income, expense, balance: income - expense, daily, byCategory }
}
