import { balanceClass, formatSignedYen, formatYen, recoveryRate } from '../utils/calendar'
import type { Totals } from '../types'

export const SummaryCards = ({ summary }: { summary: Totals | null }) => {
  const spent = summary?.spent ?? 0
  const recovered = summary?.recovered ?? 0
  const balance = summary?.balance ?? 0
  const rate = recoveryRate(spent, recovered)

  const items = [
    { label: '使用金額', value: formatYen(spent), className: 'text-slate-800' },
    { label: '回収金額', value: formatYen(recovered), className: 'text-slate-800' },
    { label: '収支', value: formatSignedYen(balance), className: balanceClass(balance) },
    { label: '回収率', value: rate === null ? '—' : `${rate}%`, className: 'text-slate-800' },
  ]

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-4">
      {items.map((item) => (
        <div key={item.label} className="rounded-lg border border-slate-200 bg-white p-3 shadow-sm">
          <p className="text-xs text-slate-500">{item.label}</p>
          <p className={`mt-1 truncate text-base font-bold sm:text-xl ${item.className}`}>{item.value}</p>
        </div>
      ))}
    </div>
  )
}
