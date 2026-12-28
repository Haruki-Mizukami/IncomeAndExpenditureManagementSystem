import { Card } from '@/shared/components'
import { balanceClass, formatSignedYen, formatYen } from '@/features/entries/utils/calendar'
import type { SharedEntry } from '../types'

const formatDateLabel = (date: string) => {
  const [y, m, d] = date.split('-').map(Number)
  const weekday = '日月火水木金土'[new Date(y, m - 1, d).getDay()]
  return `${m}月${d}日（${weekday}）`
}

/** 選択した日の、選択メンバー全員の記録（閲覧のみ） */
export const SharedDayPanel = ({ date, entries }: { date: string; entries: SharedEntry[] }) => {
  const balance = entries.reduce((sum, e) => sum + e.balance, 0)
  return (
    <Card className="space-y-3">
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-semibold">{formatDateLabel(date)}</h2>
        {entries.length > 0 && <span className={`font-semibold ${balanceClass(balance)}`}>{formatSignedYen(balance)}</span>}
      </div>
      {entries.length === 0 ? (
        <p className="text-sm text-slate-400">この日の記録はありません</p>
      ) : (
        <ul className="divide-y divide-slate-100" aria-label="この日のみんなの記録">
          {entries.map((e) => (
            <li key={e.id} className="flex items-center gap-2 py-2">
              <div className="min-w-0 flex-1">
                <p className="break-words text-sm">
                  <span className="mr-1 rounded bg-slate-100 px-1.5 text-xs text-slate-600">{e.userName}</span>
                  <span className="font-medium">{e.item}</span>
                </p>
                <p className="text-xs text-slate-500">
                  使用 {formatYen(e.spent)} / 回収 {formatYen(e.recovered)}
                  {e.memo && ` ・ ${e.memo}`}
                </p>
              </div>
              <span className={`shrink-0 whitespace-nowrap text-sm font-semibold tabular-nums ${balanceClass(e.balance)}`}>{formatSignedYen(e.balance)}</span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
