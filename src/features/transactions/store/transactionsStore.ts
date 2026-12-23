import { create } from 'zustand'
import { getErrorMessage } from '@/shared/services/apiClient'
import { transactionsService } from '../services/transactionsService'
import type { MonthlySummary, Transaction, TransactionInput } from '../types'

type TransactionsState = {
  /** 現在読み込んでいる月 YYYY-MM */
  month: string | null
  transactions: Transaction[]
  summary: MonthlySummary | null
  isLoading: boolean
  error: string | null
  fetchMonth: (month: string) => Promise<void>
  createTransaction: (input: TransactionInput) => Promise<void>
  updateTransaction: (id: string, input: TransactionInput) => Promise<void>
  deleteTransaction: (id: string) => Promise<void>
  reset: () => void
}

const initialState = {
  month: null,
  transactions: [],
  summary: null,
  isLoading: false,
  error: null,
}

export const useTransactionsStore = create<TransactionsState>((set, get) => {
  /** 変更後は集計もサーバー側の値と揃えるため、表示中の月を再取得する */
  const mutate = async (action: () => Promise<unknown>, fallback: string) => {
    set({ error: null })
    try {
      await action()
    } catch (error) {
      set({ error: getErrorMessage(error, fallback) })
      throw error
    }
    const { month } = get()
    if (month) await get().fetchMonth(month)
  }

  return {
    ...initialState,

    fetchMonth: async (month) => {
      set({ month, isLoading: true, error: null })
      try {
        const [transactions, summary] = await Promise.all([
          transactionsService.list(month),
          transactionsService.summary(month),
        ])
        // 取得中に別の月へ移動していたら結果を捨てる
        if (get().month !== month) return
        set({ transactions, summary, isLoading: false })
      } catch (error) {
        if (get().month !== month) return
        set({ isLoading: false, error: getErrorMessage(error, 'データの取得に失敗しました') })
      }
    },

    createTransaction: (input) =>
      mutate(() => transactionsService.create(input), '登録に失敗しました'),

    updateTransaction: (id, input) =>
      mutate(() => transactionsService.update(id, input), '更新に失敗しました'),

    deleteTransaction: (id) => mutate(() => transactionsService.remove(id), '削除に失敗しました'),

    reset: () => set(initialState),
  }
})
