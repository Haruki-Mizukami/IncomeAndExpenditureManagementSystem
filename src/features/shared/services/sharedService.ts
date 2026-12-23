import { apiClient } from '@/shared/services/apiClient'
import type { CombinedSummary, ShareableUser, SharedEntry } from '../types'

/** userIds が空なら全員（users パラメータを送らない） */
const usersParam = (userIds: string[]) => (userIds.length ? { users: userIds.join(',') } : {})

export const sharedService = {
  users: async () => (await apiClient.get<ShareableUser[]>('/shared/users')).data,
  summary: async (month: string, userIds: string[]) =>
    (await apiClient.get<CombinedSummary>('/shared/summary', { params: { month, ...usersParam(userIds) } })).data,
  entries: async (date: string, userIds: string[]) =>
    (await apiClient.get<SharedEntry[]>('/shared/entries', { params: { date, ...usersParam(userIds) } })).data,
}
