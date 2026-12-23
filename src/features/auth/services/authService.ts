import { apiClient } from '@/shared/services/apiClient'
import type { AuthResponse, LoginRequest, RegisterRequest, User } from '../types'

export const authService = {
  login: async (payload: LoginRequest) =>
    (await apiClient.post<AuthResponse>('/auth/login', payload)).data,
  register: async (payload: RegisterRequest) =>
    (await apiClient.post<AuthResponse>('/auth/register', payload)).data,
  me: async () => (await apiClient.get<User>('/auth/me')).data,
  updateSettings: async (settings: Pick<User, 'shareEnabled'>) =>
    (await apiClient.patch<User>('/auth/me', settings)).data,
}
