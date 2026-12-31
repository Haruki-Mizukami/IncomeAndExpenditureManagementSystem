import { apiClient } from '@/shared/services/apiClient'
import type { Entry, EntryInput, MonthlySummary } from '../types'

export const entriesService = {
  list: async (month: string) => (await apiClient.get<Entry[]>('/entries', { params: { month } })).data,
  summary: async (month: string) =>
    (await apiClient.get<MonthlySummary>('/entries/summary', { params: { month } })).data,
  create: async (input: EntryInput) => (await apiClient.post<Entry>('/entries', input)).data,
  update: async (id: string, input: EntryInput) => (await apiClient.put<Entry>(`/entries/${id}`, input)).data,
  remove: async (id: string) => {
    await apiClient.delete(`/entries/${id}`)
  },
  importCsv: async (csv: string) =>
    (await apiClient.post<{ imported: number; skipped: number; total: number }>(
      '/entries/import', { csv }, { timeout: 60000 },
    )).data,
}
