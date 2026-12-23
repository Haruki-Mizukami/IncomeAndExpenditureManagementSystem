import { getDb } from '../db.js'
import { AppError, notFoundError, validationError } from '../utils/errors.js'
import { isValidDate } from '../utils/date.js'
import { assertMonth, toEntry } from './entryService.js'
import { findUserById } from './userService.js'

/**
 * 「みんなの収支」で選べるユーザー: 公開設定がオンの人と自分自身。
 */
export const listShareableUsers = (viewerId) =>
  getDb()
    .prepare('SELECT id, name FROM users WHERE share_enabled = 1 OR id = ? ORDER BY name ASC')
    .all(viewerId)
    .map((row) => ({ id: row.id, name: row.name, isSelf: row.id === viewerId }))

/**
 * 集計対象のユーザーを決める。
 *   userIds が空 → 全員（公開しているユーザーと自分）
 *   userIds あり → その人たち。自分以外で非公開の人が含まれていればエラー
 */
export const resolveTargetUsers = (viewerId, userIds) => {
  const ids = [...new Set((userIds ?? []).filter(Boolean))]
  if (ids.length === 0) return listShareableUsers(viewerId)

  return ids.map((id) => {
    const user = findUserById(id)
    if (!user) throw notFoundError('User not found')
    if (user.id !== viewerId && !user.share_enabled) {
      throw new AppError(403, 'USER_NOT_SHARED', `${user.name} does not share their records`)
    }
    return { id: user.id, name: user.name, isSelf: user.id === viewerId }
  })
}

const placeholders = (n) => Array.from({ length: n }, () => '?').join(', ')

/**
 * 複数ユーザーの月次サマリーを合算する。
 * @returns {{ month, spent, recovered, balance, users, daily, byItem }}
 *   users: メンバー別の合計（収支の高い順）
 */
export const getCombinedSummary = (viewerId, month, userIds) => {
  assertMonth(month)
  const users = resolveTargetUsers(viewerId, userIds)
  const db = getDb()
  const ids = users.map((u) => u.id)
  const where = `user_id IN (${placeholders(ids.length)}) AND date LIKE ?`
  const params = [...ids, `${month}-%`]

  const perUser = new Map(
    db
      .prepare(
        `SELECT user_id, COUNT(*) AS count, SUM(spent) AS spent, SUM(recovered) AS recovered
         FROM entries WHERE ${where} GROUP BY user_id`,
      )
      .all(...params)
      .map((row) => [row.user_id, row]),
  )

  const members = users
    .map((u) => {
      const row = perUser.get(u.id)
      const spent = Number(row?.spent ?? 0)
      const recovered = Number(row?.recovered ?? 0)
      return { ...u, count: Number(row?.count ?? 0), spent, recovered, balance: recovered - spent }
    })
    .sort((a, b) => b.balance - a.balance || a.name.localeCompare(b.name))

  const daily = {}
  for (const row of db
    .prepare(`SELECT date, SUM(spent) AS spent, SUM(recovered) AS recovered FROM entries WHERE ${where} GROUP BY date`)
    .all(...params)) {
    const spent = Number(row.spent)
    const recovered = Number(row.recovered)
    daily[row.date] = { spent, recovered, balance: recovered - spent }
  }

  const byItem = db
    .prepare(
      `SELECT item, COUNT(*) AS count, SUM(spent) AS spent, SUM(recovered) AS recovered FROM entries
       WHERE ${where} GROUP BY item ORDER BY SUM(spent) DESC, item ASC`,
    )
    .all(...params)
    .map((row) => ({
      item: row.item,
      count: Number(row.count),
      spent: Number(row.spent),
      recovered: Number(row.recovered),
      balance: Number(row.recovered) - Number(row.spent),
    }))

  const spent = members.reduce((s, m) => s + m.spent, 0)
  const recovered = members.reduce((s, m) => s + m.recovered, 0)
  return { month, spent, recovered, balance: recovered - spent, users: members, daily, byItem }
}

/** 複数ユーザーの指定日の記録（誰の記録かが分かるよう userId / userName 付き） */
export const listCombinedEntriesByDate = (viewerId, date, userIds) => {
  if (!isValidDate(date)) throw validationError('date must be a valid YYYY-MM-DD')
  const users = resolveTargetUsers(viewerId, userIds)
  const names = new Map(users.map((u) => [u.id, u.name]))
  return getDb()
    .prepare(
      `SELECT * FROM entries WHERE user_id IN (${placeholders(users.length)}) AND date = ?
       ORDER BY created_at ASC, rowid ASC`,
    )
    .all(...users.map((u) => u.id), date)
    .map((row) => ({ ...toEntry(row), userId: row.user_id, userName: names.get(row.user_id) }))
}
