import { Card } from '@/shared/components'
import { formatYen } from '../utils/calendar'
import type { MonthlySummary, TransactionType } from '../types'

const LABEL: Record<TransactionType, string> = { expense: '支出の内訳', income: '収入の内訳' }
const BAR: Record<TransactionType, string> = { expense: 'bg-red-400', income: 'bg-green-500' }

/** カテゴリ別の合計を横棒で表示する */
export const CategoryBreakdown = ({ summary }: { summary: MonthlySummary | null }) => (
  <Card>
    {(['expense', 'income'] as const).map((type) => {
      const rows = summary?.byCategory.filter((c) => c.type === type) ?? []
      const total = type === 'income' ? summary?.income ?? 0 : summary?.expense ?? 0
      return (
        <div key={type} className="mb-4 last:mb-0">
          <h3 className="mb-2 text-sm font-semibold text-slate-700">{LABEL[type]}</h3>
          {rows.length === 0 ? (
            <p className="text-sm text-slate-400">記録はありません</p>
          ) : (
            <ul className="space-y-2">
              {rows.map((row) => {
                const percent = total ? Math.round((row.total / total) * 100) : 0
                return (
                  <li key={row.category} className="text-sm">
                    <div className="flex justify-between">
                      <span>{row.category}</span>
                      <span className="tabular-nums text-slate-600">
                        {formatYen(row.total)} <span className="text-xs text-slate-400">({percent}%)</span>
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                      <div className={`h-1.5 rounded-full ${BAR[type]}`} style={{ width: `${percent}%` }} />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )
    })}
  </Card>
)
