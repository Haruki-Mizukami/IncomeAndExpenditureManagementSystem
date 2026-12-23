import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ErrorMessage } from '@/shared/components'
import { useItemsStore } from '@/features/items/store/itemsStore'
import { CalendarGrid } from '../components/CalendarGrid'
import { DayPanel } from '../components/DayPanel'
import { ItemBreakdown } from '../components/ItemBreakdown'
import { MonthNav } from '../components/MonthNav'
import { SummaryCards } from '../components/SummaryCards'
import { useEntriesStore } from '../store/entriesStore'
import { currentMonth, isValidMonth, todayString } from '../utils/calendar'

/**
 * 月カレンダー画面。表示月は ?month=YYYY-MM で指定でき、Discord の返信からのリンクもここに来る。
 */
export const CalendarPage = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const monthParam = searchParams.get('month')
  const month = isValidMonth(monthParam) ? monthParam : currentMonth()
  const today = todayString()

  const { summary, isLoading, error, fetchMonth } = useEntriesStore()
  const fetchItems = useItemsStore((s) => s.fetchItems)
  const itemsError = useItemsStore((s) => s.error)
  const [selectedDate, setSelectedDate] = useState<string>(today)

  useEffect(() => {
    fetchMonth(month)
  }, [month, fetchMonth])

  useEffect(() => {
    fetchItems()
  }, [fetchItems])

  const changeMonth = (next: string) => {
    setSearchParams({ month: next })
    setSelectedDate(next === currentMonth() ? today : `${next}-01`)
  }

  const visibleDate = selectedDate.startsWith(month) ? selectedDate : `${month}-01`

  return (
    <div className="space-y-4">
      <MonthNav month={month} onChange={changeMonth} />

      <ErrorMessage message={error ?? itemsError} />
      <SummaryCards summary={summary} />

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className={`space-y-4 ${isLoading ? 'opacity-60' : ''}`}>
          <CalendarGrid
            month={month}
            daily={summary?.month === month ? summary.daily : {}}
            selectedDate={visibleDate}
            today={today}
            onSelectDate={setSelectedDate}
          />
          <ItemBreakdown summary={summary} />
        </div>
        <DayPanel date={visibleDate} />
      </div>
    </div>
  )
}
