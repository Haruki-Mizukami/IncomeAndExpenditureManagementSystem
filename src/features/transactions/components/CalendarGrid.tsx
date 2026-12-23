import { buildMonthGrid, formatYen } from '../utils/calendar'
import type { DailyTotal } from '../types'

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土']

type Props = {
  month: string
  daily: Record<string, DailyTotal>
  selectedDate: string | null
  today: string
  onSelectDate: (date: string) => void
}

/** 月カレンダー。各日に収入（緑）と支出（赤）の合計を表示する */
export const CalendarGrid = ({ month, daily, selectedDate, today, onSelectDate }: Props) => {
  const weeks = buildMonthGrid(month)

  return (
    <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
      <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-medium">
        {WEEKDAYS.map((d, i) => (
          <div
            key={d}
            className={`py-2 ${i === 0 ? 'text-red-500' : i === 6 ? 'text-blue-500' : 'text-slate-500'}`}
          >
            {d}
          </div>
        ))}
      </div>
      <div role="grid" aria-label="収支カレンダー">
        {weeks.map((week, w) => (
          <div role="row" key={w} className="grid grid-cols-7 border-b border-slate-100 last:border-b-0">
            {week.map((date, i) => {
              if (!date) return <div key={i} className="min-h-20 bg-slate-50/50" />
              const totals = daily[date]
              const isSelected = date === selectedDate
              const isToday = date === today
              return (
                <button
                  key={date}
                  type="button"
                  role="gridcell"
                  aria-selected={isSelected}
                  aria-label={date}
                  onClick={() => onSelectDate(date)}
                  className={`min-h-20 border-l border-slate-100 p-1 text-left align-top transition-colors first:border-l-0 hover:bg-blue-50 sm:p-2 ${
                    isSelected ? 'bg-blue-50 ring-2 ring-inset ring-blue-500' : ''
                  }`}
                >
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs ${
                      isToday ? 'bg-blue-600 font-bold text-white' : i === 0 ? 'text-red-500' : i === 6 ? 'text-blue-500' : ''
                    }`}
                  >
                    {Number(date.slice(-2))}
                  </span>
                  {totals?.income ? (
                    <span className="block truncate text-[11px] text-green-600 sm:text-xs">+{formatYen(totals.income)}</span>
                  ) : null}
                  {totals?.expense ? (
                    <span className="block truncate text-[11px] text-red-600 sm:text-xs">-{formatYen(totals.expense)}</span>
                  ) : null}
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
