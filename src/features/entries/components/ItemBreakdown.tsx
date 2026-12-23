import { Card } from '@/shared/components'
import { balanceClass, formatSignedYen, formatYen } from '../utils/calendar'
import type { ItemTotals } from '../types'

/** 項目別の月間集計（回数・使用・回収・収支） */
export const ItemBreakdown = ({ summary }: { summary: { byItem: ItemTotals[] } | null }) => {
  const rows = summary?.byItem ?? []
  return (
    <Card>
      <h3 className="mb-2 text-sm font-semibold text-slate-700">項目別</h3>
      {rows.length === 0 ? (
        <p className="text-sm text-slate-400">記録はありません</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-1 text-left font-medium">項目</th>
                <th className="py-1 text-right font-medium">回数</th>
                <th className="py-1 text-right font-medium">使用</th>
                <th className="py-1 text-right font-medium">回収</th>
                <th className="py-1 text-right font-medium">収支</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {rows.map((row) => (
                <tr key={row.item} className="border-b border-slate-100 last:border-b-0">
                  <td className="py-1.5">{row.item}</td>
                  <td className="py-1.5 text-right text-slate-500">{row.count}</td>
                  <td className="py-1.5 text-right">{formatYen(row.spent)}</td>
                  <td className="py-1.5 text-right">{formatYen(row.recovered)}</td>
                  <td className={`py-1.5 text-right font-semibold ${balanceClass(row.balance)}`}>
                    {formatSignedYen(row.balance)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}
