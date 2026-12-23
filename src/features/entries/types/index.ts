/** 収支の記録（収支 = 回収金額 - 使用金額） */
export type Entry = {
  id: string
  item: string
  spent: number
  recovered: number
  balance: number
  memo: string
  /** YYYY-MM-DD */
  date: string
  source: 'web' | 'discord'
  createdAt: string
}

export type EntryInput = Pick<Entry, 'item' | 'spent' | 'recovered' | 'memo' | 'date'>

export type Totals = { spent: number; recovered: number; balance: number }

export type ItemTotals = Totals & { item: string; count: number }

export type MonthlySummary = Totals & {
  /** YYYY-MM */
  month: string
  daily: Record<string, Totals>
  byItem: ItemTotals[]
}
