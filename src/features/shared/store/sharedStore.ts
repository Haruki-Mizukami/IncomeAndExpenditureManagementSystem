import { create } from 'zustand'
import { getErrorMessage } from '@/shared/services/apiClient'
import { sharedService } from '../services/sharedService'
import type { CombinedSummary, ShareableUser, SharedEntry } from '../types'

type SharedState = {
  users: ShareableUser[]
  /** 選択中のメンバー。空配列なら「全員」 */
  selectedIds: string[]
  summary: CombinedSummary | null
  dayEntries: SharedEntry[]
  isLoading: boolean
  error: string | null
  fetchUsers: () => Promise<void>
  toggleUser: (id: string) => void
  selectAll: () => void
  fetchSummary: (month: string) => Promise<void>
  fetchDay: (date: string) => Promise<void>
  reset: () => void
}

const initialState = {
  users: [],
  selectedIds: [],
  summary: null,
  dayEntries: [],
  isLoading: false,
  error: null,
}

// 古いリクエストの結果で新しい表示を上書きしないための識別子
let summaryRequest = 0
let dayRequest = 0

export const useSharedStore = create<SharedState>((set, get) => ({
  ...initialState,

  fetchUsers: async () => {
    try {
      const users = await sharedService.users()
      // 選択中だが一覧から消えた（非公開になった）人は外す
      const ids = new Set(users.map((u) => u.id))
      set({ users, selectedIds: get().selectedIds.filter((id) => ids.has(id)) })
    } catch (error) {
      set({ error: getErrorMessage(error, 'メンバーの取得に失敗しました') })
    }
  },

  toggleUser: (id) => {
    const { selectedIds } = get()
    set({
      selectedIds: selectedIds.includes(id) ? selectedIds.filter((s) => s !== id) : [...selectedIds, id],
    })
  },

  selectAll: () => set({ selectedIds: [] }),

  fetchSummary: async (month) => {
    const request = ++summaryRequest
    set({ isLoading: true, error: null })
    try {
      const summary = await sharedService.summary(month, get().selectedIds)
      if (request !== summaryRequest) return
      set({ summary, isLoading: false })
    } catch (error) {
      if (request !== summaryRequest) return
      set({ isLoading: false, error: getErrorMessage(error, '集計の取得に失敗しました') })
    }
  },

  fetchDay: async (date) => {
    const request = ++dayRequest
    try {
      const dayEntries = await sharedService.entries(date, get().selectedIds)
      if (request !== dayRequest) return
      set({ dayEntries })
    } catch (error) {
      if (request !== dayRequest) return
      set({ dayEntries: [], error: getErrorMessage(error, '記録の取得に失敗しました') })
    }
  },

  reset: () => set(initialState),
}))
