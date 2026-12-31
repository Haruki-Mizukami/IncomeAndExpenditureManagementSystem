import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ErrorMessage } from '@/shared/components'
import { useScrollIntoViewOnMobile } from '@/shared/hooks/useScrollIntoViewOnMobile'
import { useItemsStore } from '@/features/items/store/itemsStore'
import { CalendarGrid } from '../components/CalendarGrid'
import { DayPanel } from '../components/DayPanel'
import { ItemBreakdown } from '../components/ItemBreakdown'
import { MonthNav } from '../components/MonthNav'
import { SummaryCards } from '../components/SummaryCards'
import { CsvImport } from '../components/CsvImport'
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
  const [dayPanelRef, scrollToDayPanel] = useScrollIntoViewOnMobile<HTMLDivElement>()

  const selectDate = (date: string) => {
    setSelectedDate(date)
    scrollToDayPanel()
  }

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

      {/*
        スマホ: カレンダー → 選んだ日 → 項目別 の順に縦に並べる（contents で子要素を並び替え対象にする）
        PC（lg 以上）: 左にカレンダーと項目別、右に選んだ日
      */}
      <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[1fr_380px] lg:items-start">
        <div className={`contents lg:block lg:space-y-4 ${isLoading ? '[&>*]:opacity-60' : ''}`}>
          <div className="order-1">
            <CalendarGrid
              month={month}
              daily={summary?.month === month ? summary.daily : {}}
              selectedDate={visibleDate}
              today={today}
              onSelectDate={selectDate}
            />
          </div>
          <div className="order-3">
            <ItemBreakdown summary={summary} />
          </div>
        </div>
        <div ref={dayPanelRef} className="order-2 scroll-mt-16 space-y-4">
          <DayPanel date={visibleDate} />
          <CsvImport onImported={() => fetchMonth(month)} />
        </div>
      </div>
    </div>
  )
}
