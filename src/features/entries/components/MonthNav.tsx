import { Button } from '@/shared/components'
import { currentMonth, formatMonthLabel, shiftMonth } from '../utils/calendar'

type Props = {
  month: string
  onChange: (month: string) => void
  /** 月表示の下に添える説明（任意） */
  caption?: string
}

/** 前月・翌月の切り替えと「今月に戻る」 */
export const MonthNav = ({ month, onChange, caption }: Props) => (
  <div className="flex items-center justify-between gap-2">
    <Button variant="secondary" aria-label="前の月" onClick={() => onChange(shiftMonth(month, -1))}>
      ←
    </Button>
    <div className="text-center">
      <h1 className="text-xl font-bold">{formatMonthLabel(month)}</h1>
      {caption && <p className="text-xs text-slate-500">{caption}</p>}
      {month !== currentMonth() && (
        <button type="button" className="text-xs text-blue-600 hover:underline" onClick={() => onChange(currentMonth())}>
          今月に戻る
        </button>
      )}
    </div>
    <Button variant="secondary" aria-label="次の月" onClick={() => onChange(shiftMonth(month, 1))}>
      →
    </Button>
  </div>
)
