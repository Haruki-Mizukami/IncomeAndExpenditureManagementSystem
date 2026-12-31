import { Card } from '@/shared/components'
import { balanceClass, formatSignedYen, formatYen } from '../utils/calendar'
import type { ItemTotals } from '../types'

/**
 * 項目別の月間集計（回数・使用・回収・収支）。
 * スマホでは表の代わりに、1 項目 2 行のリストで表示する。
 */
export const ItemBreakdown = ({ summary }: { summary: { byItem: ItemTotals[] } | null }) => {
  const rows = summary?.byItem ?? []
  return (
    <Card>
      <h3 className="mb-2 text-sm font-semibold text-slate-700">項目別</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-400">記録はありません</p>
      ) : (
        <>
          <ul className="divide-y divide-slate-100 sm:hidden" aria-label="項目別の収支">
            {rows.map((row) => (
              <li key={JSON.stringify(row.item)} className="py-2">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="min-w-0 break-words text-sm font-medium">{row.item}</span>
                  <span className={`shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums ${balanceClass(row.balance)}`}>
                    {formatSignedYen(row.balance)}
                  </span>
                </div>
                <p className="text-xs tabular-nums text-slate-500">
                  {row.count} 回 ・ 使用 {formatYen(row.spent)} / 回収 {formatYen(row.recovered)}
                </p>
              </li>
            ))}
          </ul>

          <table className="hidden w-full text-sm sm:table">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-1 text-left font-medium">項目</th>
                <th className="whitespace-nowrap py-1 text-right font-medium">回数</th>
                <th className="py-1 text-right font-medium">使用</th>
                <th className="py-1 text-right font-medium">回収</th>
                <th className="py-1 text-right font-medium">収支</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {rows.map((row) => (
                <tr key={JSON.stringify(row.item)} className="border-b border-slate-100 last:border-b-0">
                  <td className="py-1.5">{row.item}</td>
                  <td className="py-1.5 text-right text-slate-500">{row.count}</td>
                  <td className="whitespace-nowrap py-1.5 pl-2 text-right">{formatYen(row.spent)}</td>
                  <td className="whitespace-nowrap py-1.5 pl-2 text-right">{formatYen(row.recovered)}</td>
                  <td className={`whitespace-nowrap py-1.5 pl-2 text-right font-semibold ${balanceClass(row.balance)}`}>
                    {formatSignedYen(row.balance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Card>
  )
}
