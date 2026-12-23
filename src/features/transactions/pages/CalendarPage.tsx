import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Button, ErrorMessage } from '@/shared/components'
import { CalendarGrid } from '../components/CalendarGrid'
import { CategoryBreakdown } from '../components/CategoryBreakdown'
import { DayPanel } from '../components/DayPanel'
import { SummaryCards } from '../components/SummaryCards'
import { useTransactionsStore } from '../store/transactionsStore'
import { currentMonth, formatMonthLabel, isValidMonth, shiftMonth, todayString } from '../utils/calendar'

/**
 * 月カレンダー画面。表示月は ?month=YYYY-MM で指定でき、Discord の返信からのリンクもここに来る。
 */
export const CalendarPage = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const monthParam = searchParams.get('month')
  const month = isValidMonth(monthParam) ? monthParam : currentMonth()
  const today = todayString()

  const { summary, isLoading, error, fetchMonth } = useTransactionsStore()
  const [selectedDate, setSelectedDate] = useState<string>(today)

  useEffect(() => {
    fetchMonth(month)
  }, [month, fetchMonth])

  const changeMonth = (next: string) => {
    setSearchParams({ month: next })
    setSelectedDate(next === currentMonth() ? today : `${next}-01`)
  }

  const visibleDate = selectedDate.startsWith(month) ? selectedDate : `${month}-01`

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Button variant="secondary" aria-label="前の月" onClick={() => changeMonth(shiftMonth(month, -1))}>
          ←
        </Button>
        <div className="text-center">
          <h1 className="text-xl font-bold">{formatMonthLabel(month)}</h1>
          {month !== currentMonth() && (
            <button type="button" className="text-xs text-blue-600 hover:underline" onClick={() => changeMonth(currentMonth())}>
              今月に戻る
            </button>
          )}
        </div>
        <Button variant="secondary" aria-label="次の月" onClick={() => changeMonth(shiftMonth(month, 1))}>
          →
        </Button>
      </div>

      <ErrorMessage message={error} />
      <SummaryCards summary={summary} />

      <div className="grid gap-4 lg:grid-cols-[1fr_360px]">
        <div className={`space-y-4 ${isLoading ? 'opacity-60' : ''}`}>
          <CalendarGrid
            month={month}
            daily={summary?.month === month ? summary.daily : {}}
            selectedDate={visibleDate}
            today={today}
            onSelectDate={setSelectedDate}
          />
          <CategoryBreakdown summary={summary} />
        </div>
        <DayPanel date={visibleDate} />
      </div>
    </div>
  )
}
