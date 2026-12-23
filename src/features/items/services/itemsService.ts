import { apiClient } from '@/shared/services/apiClient'
import type { Item } from '../types'

export const itemsService = {
  list: async () => (await apiClient.get<Item[]>('/items')).data,
  create: async (name: string) => (await apiClient.post<Item>('/items', { name })).data,
  remove: async (id: string) => {
    await apiClient.delete(`/items/${id}`)
  },
}
