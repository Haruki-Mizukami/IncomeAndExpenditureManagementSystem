import { config } from '../config.js'

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/
const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/

/** YYYY-MM-DD 形式かつ実在する日付か */
export const isValidDate = (value) => {
  if (typeof value !== 'string') return false
  const m = DATE_RE.exec(value)
  if (!m) return false
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(Date.UTC(y, mo - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d
}

/** YYYY-MM 形式か */
export const isValidMonth = (value) => typeof value === 'string' && MONTH_RE.test(value)

/** 設定タイムゾーン（既定: Asia/Tokyo）での今日の日付 YYYY-MM-DD */
export const today = (now = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: config.timeZone }).format(now)

/** 設定タイムゾーンでの今月 YYYY-MM */
export const currentMonth = (now = new Date()) => today(now).slice(0, 7)

/** 月の日数 */
export const daysInMonth = (month) => {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m, 0)).getUTCDate()
}

/** 月初日の曜日（0=日曜） */
export const firstWeekday = (month) => {
  const [y, m] = month.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, 1)).getUTCDay()
}
