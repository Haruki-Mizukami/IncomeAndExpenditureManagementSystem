import { AxiosError, AxiosHeaders } from 'axios'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { STORAGE_KEYS } from '@/shared/constants'
import { useAuthStore } from './authStore'
import { authService } from '../services/authService'

vi.mock('../services/authService', () => ({
  authService: { login: vi.fn(), register: vi.fn(), me: vi.fn(), updateSettings: vi.fn() },
}))

const service = vi.mocked(authService)
const user = { id: 'u1', name: 'Alice', email: 'a@example.com', discordLinked: false, shareEnabled: true, createdAt: '' }

describe('authStore', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    useAuthStore.getState().logout()
  })

  it('logs in and persists the session', async () => {
    service.login.mockResolvedValue({ token: 'jwt', user })
    await useAuthStore.getState().login({ email: 'a@example.com', password: 'password123' })

    expect(useAuthStore.getState().isAuthenticated).toBe(true)
    expect(localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN)).toBe('jwt')
  })

  it('maps INVALID_CREDENTIALS to a Japanese message', async () => {
    const error = new AxiosError('Request failed', '401', undefined, undefined, {
      status: 401,
      statusText: 'Unauthorized',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { error: { code: 'INVALID_CREDENTIALS', message: 'Invalid credentials' } },
    })
    service.login.mockRejectedValue(error)

    await expect(useAuthStore.getState().login({ email: 'a', password: 'b' })).rejects.toBe(error)
    expect(useAuthStore.getState().error).toBe('メールアドレスまたはパスワードが正しくありません')
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
  })

  it('explains how long to wait after too many failed logins', async () => {
    const error = new AxiosError('Request failed', '429', undefined, undefined, {
      status: 429,
      statusText: 'Too Many Requests',
      headers: { 'retry-after': '600' },
      config: { headers: new AxiosHeaders() },
      data: { error: { code: 'TOO_MANY_ATTEMPTS', message: 'Too many failed login attempts.' } },
    })
    service.login.mockRejectedValue(error)

    await expect(useAuthStore.getState().login({ email: 'a', password: 'b' })).rejects.toBe(error)
    expect(useAuthStore.getState().error).toBe(
      'ログインの失敗が続いたため、一時的にログインできません。約 10 分後にもう一度お試しください',
    )
  })

  it('restores and clears the session', () => {
    localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, 'jwt')
    localStorage.setItem(STORAGE_KEYS.USER_INFO, JSON.stringify(user))
    useAuthStore.getState().initializeAuth()
    expect(useAuthStore.getState().user?.name).toBe('Alice')

    useAuthStore.getState().logout()
    expect(localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN)).toBeNull()
    expect(useAuthStore.getState().isAuthenticated).toBe(false)
  })
})
