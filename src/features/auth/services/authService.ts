import { apiClient } from '@/shared/services/apiClient'
import type { AuthResponse, Invite, LoginRequest, RegisterRequest, User } from '../types'

export const authService = {
  login: async (payload: LoginRequest) =>
    (await apiClient.post<AuthResponse>('/auth/login', payload)).data,
  invite: async (token: string) => (await apiClient.post<Invite>('/auth/invite', { token })).data,
  register: async (payload: RegisterRequest) =>
    (await apiClient.post<AuthResponse>('/auth/register', payload)).data,
  me: async () => (await apiClient.get<User>('/auth/me')).data,
}
