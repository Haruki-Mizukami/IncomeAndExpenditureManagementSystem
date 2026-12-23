import { daysInMonth, firstWeekday } from '../utils/date.js'

const yenFormatter = new Intl.NumberFormat('ja-JP')

/** 1234 -> "¥1,234" */
export const formatYen = (amount) => `¥${yenFormatter.format(amount)}`

/** 符号付きの金額表示 */
export const formatSignedYen = (amount) => `${amount < 0 ? '-' : '+'}${formatYen(Math.abs(amount))}`

/**
 * カレンダーのセルに収まる短い金額表記
 * 980 -> "+980", -12345 -> "-12k", 1500000 -> "+1.5M"
 */
export const compactAmount = (amount) => {
  const sign = amount < 0 ? '-' : '+'
  const abs = Math.abs(amount)
  if (abs < 1000) return `${sign}${abs}`
  if (abs < 10_000) return `${sign}${trimZero((abs / 1000).toFixed(1))}k`
  if (abs < 1_000_000) return `${sign}${Math.round(abs / 1000)}k`
  return `${sign}${trimZero((abs / 1_000_000).toFixed(1))}M`
}

const trimZero = (s) => s.replace(/\.0$/, '')

const CELL = 6
const WEEK_HEADER = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

/**
 * 等幅のテキストカレンダーを作る（Discord のコードブロックで表示する想定）。
 * 各週は「日付行」と「その日の収支（収入-支出）行」の 2 行で表す。
 * @param {string} month YYYY-MM
 * @param {Record<string, {income:number, expense:number}>} daily
 */
export const renderTextCalendar = (month, daily) => {
  const totalDays = daysInMonth(month)
  const offset = firstWeekday(month)
  const lines = [WEEK_HEADER.map((d) => d.padStart(CELL - 1).padEnd(CELL)).join('')]

  for (let start = 1 - offset; start <= totalDays; start += 7) {
    const dayCells = []
    const amountCells = []
    for (let i = 0; i < 7; i++) {
      const day = start + i
      if (day < 1 || day > totalDays) {
        dayCells.push(''.padEnd(CELL))
        amountCells.push(''.padEnd(CELL))
        continue
      }
      const entry = daily[`${month}-${String(day).padStart(2, '0')}`]
      const net = entry ? entry.income - entry.expense : null
      dayCells.push(String(day).padStart(CELL - 1).padEnd(CELL))
      amountCells.push((net === null ? '·' : compactAmount(net)).padStart(CELL - 1).padEnd(CELL))
    }
    lines.push(dayCells.join('').trimEnd(), amountCells.join('').trimEnd(), '')
  }

  return lines.join('\n').trimEnd()
}

/** 取引 1 件の 1 行表示 */
export const formatTransactionLine = (tx) => {
  const icon = tx.type === 'income' ? '🟢' : '🔴'
  const memo = tx.memo ? ` — ${tx.memo}` : ''
  return `${icon} ${tx.date} ${tx.category} ${formatYen(tx.amount)}${memo}`
}
