import { Card } from '@/shared/components'
import { balanceClass, formatSignedYen, formatYen, recoveryRate } from '@/features/entries/utils/calendar'
import type { MemberTotals } from '../types'

const formatRate = (spent: number, recovered: number) => {
  const rate = recoveryRate(spent, recovered)
  return rate === null ? '—' : `${rate}%`
}

/**
 * メンバー別の合計（収支の高い順）。
 * スマホでは表の代わりに、1 人 2 行のリストで表示する。
 */
export const MemberRanking = ({ members }: { members: MemberTotals[] }) => (
  <Card>
    <h3 className="mb-2 text-sm font-semibold text-slate-700">メンバー別</h3>
    {members.length === 0 ? (
      <p className="text-sm text-slate-400">メンバーがいません</p>
    ) : (
      <>
        <ol className="divide-y divide-slate-100 sm:hidden" aria-label="メンバー別の収支（スマホ）">
          {members.map((m, i) => (
            <li key={m.id} className={`py-2 ${m.isSelf ? '-mx-2 rounded bg-blue-50/50 px-2' : ''}`}>
              <div className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate text-sm">
                  <span className="mr-1.5 text-slate-400">{i + 1}</span>
                  <span className="font-medium">{m.name}</span>
                </span>
                <span className={`shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums ${balanceClass(m.balance)}`}>
                  {formatSignedYen(m.balance)}
                </span>
              </div>
              <p className="text-xs tabular-nums text-slate-500">
                {m.count} 回 ・ 使用 {formatYen(m.spent)} / 回収 {formatYen(m.recovered)} ・ 回収率{' '}
                {formatRate(m.spent, m.recovered)}
              </p>
            </li>
          ))}
        </ol>

        <table className="hidden w-full text-sm sm:table" aria-label="メンバー別の収支">
          <thead>
            <tr className="border-b border-slate-200 text-xs text-slate-500">
              <th className="py-1 text-left font-medium">#</th>
              <th className="py-1 text-left font-medium">名前</th>
              <th className="whitespace-nowrap py-1 text-right font-medium">回数</th>
              <th className="py-1 text-right font-medium">使用</th>
              <th className="py-1 text-right font-medium">回収</th>
              <th className="whitespace-nowrap py-1 text-right font-medium">回収率</th>
              <th className="py-1 text-right font-medium">収支</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {members.map((m, i) => (
              <tr key={m.id} className={`border-b border-slate-100 last:border-b-0 ${m.isSelf ? 'bg-blue-50/50' : ''}`}>
                <td className="py-1.5 text-slate-400">{i + 1}</td>
                <td className="py-1.5">{m.name}</td>
                <td className="py-1.5 text-right text-slate-500">{m.count}</td>
                <td className="whitespace-nowrap py-1.5 pl-2 text-right">{formatYen(m.spent)}</td>
                <td className="whitespace-nowrap py-1.5 pl-2 text-right">{formatYen(m.recovered)}</td>
                <td className="whitespace-nowrap py-1.5 pl-2 text-right text-slate-500">{formatRate(m.spent, m.recovered)}</td>
                <td className={`whitespace-nowrap py-1.5 pl-2 text-right font-semibold ${balanceClass(m.balance)}`}>
                  {formatSignedYen(m.balance)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </>
    )}
  </Card>
)
