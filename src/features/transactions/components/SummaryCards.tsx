import { formatSignedYen, formatYen } from '../utils/calendar'
import type { MonthlySummary } from '../types'

export const SummaryCards = ({ summary }: { summary: MonthlySummary | null }) => {
  const income = summary?.income ?? 0
  const expense = summary?.expense ?? 0
  const balance = summary?.balance ?? 0

  const items = [
    { label: '収入', value: formatYen(income), className: 'text-green-600' },
    { label: '支出', value: formatYen(expense), className: 'text-red-600' },
    { label: '収支', value: formatSignedYen(balance), className: balance >= 0 ? 'text-blue-600' : 'text-red-600' },
  ]

  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-4">
      {items.map((item) => (
        <div key={item.label} className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
          <p className="text-xs text-slate-500">{item.label}</p>
          <p className={`mt-1 truncate text-base font-bold sm:text-xl ${item.className}`}>{item.value}</p>
        </div>
      ))}
    </div>
  )
}
