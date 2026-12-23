import { create } from 'zustand'
import { getErrorCode, getErrorMessage } from '@/shared/services/apiClient'
import { itemsService } from '../services/itemsService'
import type { Item } from '../types'

type ItemsState = {
  /** よく使う順 */
  items: Item[]
  isLoaded: boolean
  error: string | null
  fetchItems: () => Promise<void>
  addItem: (name: string) => Promise<void>
  removeItem: (id: string) => Promise<void>
  reset: () => void
}

const ERROR_MESSAGES: Record<string, string> = {
  ITEM_EXISTS: 'その項目はすでに登録されています',
  TOO_MANY_ITEMS: '登録できる項目の上限（100 件）に達しています',
}

export const useItemsStore = create<ItemsState>((set, get) => ({
  items: [],
  isLoaded: false,
  error: null,

  fetchItems: async () => {
    try {
      set({ items: await itemsService.list(), isLoaded: true, error: null })
    } catch (error) {
      set({ error: getErrorMessage(error, '項目の取得に失敗しました') })
    }
  },

  addItem: async (name) => {
    set({ error: null })
    try {
      await itemsService.create(name)
    } catch (error) {
      const code = getErrorCode(error)
      set({ error: (code && ERROR_MESSAGES[code]) || getErrorMessage(error, '項目の登録に失敗しました') })
      throw error
    }
    await get().fetchItems()
  },

  removeItem: async (id) => {
    set({ error: null })
    try {
      await itemsService.remove(id)
      set({ items: get().items.filter((i) => i.id !== id) })
    } catch (error) {
      set({ error: getErrorMessage(error, '項目の削除に失敗しました') })
      throw error
    }
  },

  reset: () => set({ items: [], isLoaded: false, error: null }),
}))
