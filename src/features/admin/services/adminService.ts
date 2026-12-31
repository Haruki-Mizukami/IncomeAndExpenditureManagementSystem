import { apiClient } from '@/shared/services/apiClient'
import type { User } from '@/features/auth/types'

export type UserInput = {
  name: string
  loginId: string
  isAdmin: boolean
  password?: string
}

export const adminService = {
  listUsers: async () => (await apiClient.get<User[]>('/admin/users')).data,
  createUser: async (input: UserInput) => (await apiClient.post<User>('/admin/users', input)).data,
  updateUser: async (id: string, input: UserInput) =>
    (await apiClient.put<User>(`/admin/users/${id}`, input)).data,
  invite: async (loginId: string) =>
    (await apiClient.post<{ url: string; expiresAt: string }>('/admin/invites', { loginId })).data,
}
