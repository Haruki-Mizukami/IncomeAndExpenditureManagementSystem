import { Card } from '@/shared/components'
import { balanceClass, formatSignedYen, formatYen, recoveryRate } from '@/features/entries/utils/calendar'
import type { MemberTotals } from '../types'

/** メンバー別の合計（収支の高い順） */
export const MemberRanking = ({ members }: { members: MemberTotals[] }) => (
  <Card>
    <h3 className="mb-2 text-sm font-semibold text-slate-700">メンバー別</h3>
    {members.length === 0 ? (
      <p className="text-sm text-slate-400">メンバーがいません</p>
    ) : (
      <div className="overflow-x-auto">
        <table className="w-full text-sm" aria-label="メンバー別の収支">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500">
              <th className="py-1 text-left font-medium">#</th>
              <th className="py-1 text-left font-medium">名前</th>
              <th className="py-1 text-right font-medium">回数</th>
              <th className="py-1 text-right font-medium">使用</th>
              <th className="py-1 text-right font-medium">回収</th>
              <th className="py-1 text-right font-medium">回収率</th>
              <th className="py-1 text-right font-medium">収支</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {members.map((m, i) => {
              const rate = recoveryRate(m.spent, m.recovered)
              return (
                <tr key={m.id} className={`border-b border-slate-100 last:border-b-0 ${m.isSelf ? 'bg-blue-50/50' : ''}`}>
                  <td className="py-1.5 text-slate-400">{i + 1}</td>
                  <td className="py-1.5">{m.name}</td>
                  <td className="py-1.5 text-right text-slate-500">{m.count}</td>
                  <td className="py-1.5 text-right">{formatYen(m.spent)}</td>
                  <td className="py-1.5 text-right">{formatYen(m.recovered)}</td>
                  <td className="py-1.5 text-right text-slate-500">{rate === null ? '—' : `${rate}%`}</td>
                  <td className={`py-1.5 text-right font-semibold ${balanceClass(m.balance)}`}>{formatSignedYen(m.balance)}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    )}
  </Card>
)
