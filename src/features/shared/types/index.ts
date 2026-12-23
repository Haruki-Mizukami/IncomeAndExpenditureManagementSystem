import type { Entry, ItemTotals, Totals } from '@/features/entries/types'

/** 「みんなの収支」で選べるユーザー（公開中の人と自分） */
export type ShareableUser = {
  id: string
  name: string
  isSelf: boolean
}

export type MemberTotals = ShareableUser & Totals & { count: number }

/** 複数ユーザーの合算サマリー */
export type CombinedSummary = Totals & {
  month: string
  /** メンバー別の合計（収支の高い順） */
  users: MemberTotals[]
  daily: Record<string, Totals>
  byItem: ItemTotals[]
}

export type SharedEntry = Entry & { userId: string; userName: string }
