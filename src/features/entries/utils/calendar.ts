const pad = (n: number) => String(n).padStart(2, '0')

const MONTH_RE = /^(\d{4})-(0[1-9]|1[0-2])$/

export const isValidMonth = (value: string | null | undefined): value is string =>
  !!value && MONTH_RE.test(value)

/** ローカル時刻での今日 YYYY-MM-DD */
export const todayString = (now = new Date()) =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`

/** ローカル時刻での今月 YYYY-MM */
export const currentMonth = (now = new Date()) => todayString(now).slice(0, 7)

/** 月を delta ヶ月ずらす（"2026-12", 1 -> "2027-01"） */
export const shiftMonth = (month: string, delta: number) => {
  const [y, m] = month.split('-').map(Number)
  const index = y * 12 + (m - 1) + delta
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`
}

/** "2026-12" -> "2026年12月" */
export const formatMonthLabel = (month: string) => {
  const [y, m] = month.split('-').map(Number)
  return `${y}年${m}月`
}

/**
 * 日曜始まりのカレンダーグリッド（週ごとの配列）。月外のセルは null。
 */
export const buildMonthGrid = (month: string): (string | null)[][] => {
  const [y, m] = month.split('-').map(Number)
  const firstWeekday = new Date(Date.UTC(y, m - 1, 1)).getUTCDay()
  const totalDays = new Date(Date.UTC(y, m, 0)).getUTCDate()

  const cells: (string | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: totalDays }, (_, i) => `${month}-${pad(i + 1)}`),
  ]
  while (cells.length % 7 !== 0) cells.push(null)

  return Array.from({ length: cells.length / 7 }, (_, w) => cells.slice(w * 7, w * 7 + 7))
}

const yen = new Intl.NumberFormat('ja-JP')

/** 1234 -> "¥1,234" */
export const formatYen = (amount: number) => `¥${yen.format(amount)}`

/** 符号付き: 1234 -> "+¥1,234", -50 -> "-¥50" */
export const formatSignedYen = (amount: number) =>
  `${amount < 0 ? '-' : '+'}${formatYen(Math.abs(amount))}`

/** 回収率（%、小数 1 桁）。使用金額 0 のときは null */
export const recoveryRate = (spent: number, recovered: number) =>
  spent > 0 ? Math.round((recovered / spent) * 1000) / 10 : null

/** 収支の色（Tailwind クラス） */
export const balanceClass = (balance: number) =>
  balance > 0 ? 'text-green-600' : balance < 0 ? 'text-red-600' : 'text-slate-500'

const compactYen = new Intl.NumberFormat('ja-JP', { notation: 'compact', maximumFractionDigits: 1 })

/** スマホのカレンダー用の短い表記: 15000 -> "+1.5万", -118500 -> "-11.9万", 0 -> "±0" */
export const formatCompactSignedYen = (amount: number) =>
  amount === 0 ? '±0' : `${amount < 0 ? '-' : '+'}${compactYen.format(Math.abs(amount))}`
