import { balanceClass, buildMonthGrid, formatCompactSignedYen, formatSignedYen, formatYen } from '../utils/calendar'
import type { Totals } from '../types'

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土']

type Props = {
  month: string
  daily: Record<string, Totals>
  selectedDate: string | null
  today: string
  onSelectDate: (date: string) => void
}

/** 月カレンダー。各日に収支（回収 - 使用）と、使用・回収の合計を表示する */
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
              if (!date) return <div key={i} className="min-h-16 bg-slate-50/50 sm:min-h-20" />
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
                  className={`min-h-16 border-l border-slate-100 p-1 text-left align-top transition-colors first:border-l-0 hover:bg-blue-50 sm:min-h-20 sm:p-2 ${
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
                  {totals && (
                    <>
                      {/* スマホは「+1.5万」の短い表記、sm 以上は正式な金額 */}
                      <span
                        className={`block truncate text-[11px] font-semibold tracking-tight sm:hidden ${balanceClass(totals.balance)}`}
                      >
                        {formatCompactSignedYen(totals.balance)}
                      </span>
                      <span className={`hidden truncate text-sm font-semibold sm:block ${balanceClass(totals.balance)}`}>
                        {formatSignedYen(totals.balance)}
                      </span>
                      <span className="hidden truncate text-[10px] text-slate-400 md:block">
                        使 {formatYen(totals.spent)}
                      </span>
                      <span className="hidden truncate text-[10px] text-slate-400 md:block">
                        回 {formatYen(totals.recovered)}
                      </span>
                    </>
                  )}
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
