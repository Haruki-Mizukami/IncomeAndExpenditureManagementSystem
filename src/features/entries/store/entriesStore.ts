import { create } from 'zustand'
import { getErrorMessage } from '@/shared/services/apiClient'
import { entriesService } from '../services/entriesService'
import type { Entry, EntryInput, MonthlySummary } from '../types'

type EntriesState = {
  /** 現在読み込んでいる月 YYYY-MM */
  month: string | null
  entries: Entry[]
  summary: MonthlySummary | null
  isLoading: boolean
  error: string | null
  fetchMonth: (month: string) => Promise<void>
  createEntry: (input: EntryInput) => Promise<void>
  updateEntry: (id: string, input: EntryInput) => Promise<void>
  deleteEntry: (id: string) => Promise<void>
  reset: () => void
}

const initialState = {
  month: null,
  entries: [],
  summary: null,
  isLoading: false,
  error: null,
}

export const useEntriesStore = create<EntriesState>((set, get) => {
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
        const [entries, summary] = await Promise.all([entriesService.list(month), entriesService.summary(month)])
        // 取得中に別の月へ移動していたら結果を捨てる
        if (get().month !== month) return
        set({ entries, summary, isLoading: false })
      } catch (error) {
        if (get().month !== month) return
        set({ isLoading: false, error: getErrorMessage(error, 'データの取得に失敗しました') })
      }
    },

    createEntry: (input) => mutate(() => entriesService.create(input), '登録に失敗しました'),
    updateEntry: (id, input) => mutate(() => entriesService.update(id, input), '更新に失敗しました'),
    deleteEntry: (id) => mutate(() => entriesService.remove(id), '削除に失敗しました'),

    reset: () => set(initialState),
  }
})
