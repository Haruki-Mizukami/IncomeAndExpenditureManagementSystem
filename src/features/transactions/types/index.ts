export type TransactionType = 'income' | 'expense'

export type Transaction = {
  id: string
  type: TransactionType
  amount: number
  category: string
  memo: string
  /** YYYY-MM-DD */
  date: string
  source: 'web' | 'discord'
  createdAt: string
}

export type TransactionInput = Pick<Transaction, 'type' | 'amount' | 'category' | 'memo' | 'date'>

export type DailyTotal = { income: number; expense: number }

export type MonthlySummary = {
  /** YYYY-MM */
  month: string
  income: number
  expense: number
  balance: number
  daily: Record<string, DailyTotal>
  byCategory: { type: TransactionType; category: string; total: number }[]
}
