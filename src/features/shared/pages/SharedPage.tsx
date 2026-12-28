import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Card, ErrorMessage } from '@/shared/components'
import { useScrollIntoViewOnMobile } from '@/shared/hooks/useScrollIntoViewOnMobile'
import { useAuthStore } from '@/features/auth/store/authStore'
import { CalendarGrid } from '@/features/entries/components/CalendarGrid'
import { ItemBreakdown } from '@/features/entries/components/ItemBreakdown'
import { MonthNav } from '@/features/entries/components/MonthNav'
import { SummaryCards } from '@/features/entries/components/SummaryCards'
import { currentMonth, isValidMonth, todayString } from '@/features/entries/utils/calendar'
import { MemberRanking } from '../components/MemberRanking'
import { MemberSelector } from '../components/MemberSelector'
import { SharedDayPanel } from '../components/SharedDayPanel'
import { useSharedStore } from '../store/sharedStore'

/**
 * みんなの収支: 全員または選んだメンバーの記録を合算して表示する。
 * 表示月は ?month=YYYY-MM（Discord の /total からのリンクもここに来る）。
 */
export const SharedPage = () => {
  const [searchParams, setSearchParams] = useSearchParams()
  const monthParam = searchParams.get('month')
  const month = isValidMonth(monthParam) ? monthParam : currentMonth()
  const today = todayString()

  const { user, setShareEnabled } = useAuthStore()
  const { users, selectedIds, summary, dayEntries, isLoading, error, fetchUsers, toggleUser, selectAll, fetchSummary, fetchDay } =
    useSharedStore()
  const [selectedDate, setSelectedDate] = useState(today)
  const [settingError, setSettingError] = useState<string | null>(null)
  const [dayPanelRef, scrollToDayPanel] = useScrollIntoViewOnMobile<HTMLDivElement>()

  const selectDate = (date: string) => {
    setSelectedDate(date)
    scrollToDayPanel()
  }

  const visibleDate = selectedDate.startsWith(month) ? selectedDate : `${month}-01`
  const selectionKey = selectedIds.join(',')

  useEffect(() => {
    fetchUsers()
  }, [fetchUsers])

  // selectionKey はストアの selectedIds の変化を検知するために依存に含める
  useEffect(() => {
    fetchSummary(month)
  }, [month, selectionKey, fetchSummary])

  useEffect(() => {
    fetchDay(visibleDate)
  }, [visibleDate, selectionKey, fetchDay])

  const changeMonth = (next: string) => {
    setSearchParams({ month: next })
    setSelectedDate(next === currentMonth() ? today : `${next}-01`)
  }

  const toggleShare = async (enabled: boolean) => {
    setSettingError(null)
    try {
      await setShareEnabled(enabled)
      await fetchUsers()
      await fetchSummary(month)
    } catch {
      setSettingError('設定の変更に失敗しました')
    }
  }

  const memberCount = summary?.users.length ?? 0
  const caption = selectedIds.length === 0 ? `全員（${memberCount} 人）の合算` : `${memberCount} 人の合算`

  return (
    <div className="space-y-4">
      <MonthNav month={month} onChange={changeMonth} caption={caption} />

      <Card className="space-y-3">
        <MemberSelector users={users} selectedIds={selectedIds} onToggle={toggleUser} onSelectAll={selectAll} />
        <label className="flex items-center gap-2 text-sm text-slate-600">
          <input
            type="checkbox"
            checked={user?.shareEnabled ?? true}
            onChange={(e) => toggleShare(e.target.checked)}
          />
          自分の収支をほかのユーザーに公開する（オフにすると、ほかの人の「みんなの収支」と Discord の /total に含まれません）
        </label>
        <ErrorMessage message={settingError} />
      </Card>

      <ErrorMessage message={error} />
      <SummaryCards summary={summary} />

      {/* スマホ: カレンダー → 選んだ日 → メンバー別 → 項目別。PC: 左に集計、右に選んだ日 */}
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
            <MemberRanking members={summary?.users ?? []} />
          </div>
          <div className="order-4">
            <ItemBreakdown summary={summary} />
          </div>
        </div>
        <div ref={dayPanelRef} className="order-2 scroll-mt-16">
          <SharedDayPanel date={visibleDate} entries={dayEntries} />
        </div>
      </div>
    </div>
  )
}
