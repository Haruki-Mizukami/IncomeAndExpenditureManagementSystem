import { apiClient } from '@/shared/services/apiClient'
import type { MonthlySummary, Transaction, TransactionInput } from '../types'

export const transactionsService = {
  list: async (month: string) =>
    (await apiClient.get<Transaction[]>('/transactions', { params: { month } })).data,
  summary: async (month: string) =>
    (await apiClient.get<MonthlySummary>('/transactions/summary', { params: { month } })).data,
  create: async (input: TransactionInput) =>
    (await apiClient.post<Transaction>('/transactions', input)).data,
  update: async (id: string, input: TransactionInput) =>
    (await apiClient.put<Transaction>(`/transactions/${id}`, input)).data,
  remove: async (id: string) => {
    await apiClient.delete(`/transactions/${id}`)
  },
}
