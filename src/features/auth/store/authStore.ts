import { isAxiosError } from 'axios'
import { create } from 'zustand'
import { STORAGE_KEYS } from '@/shared/constants'
import { getErrorCode, getErrorMessage } from '@/shared/services/apiClient'
import { authService } from '../services/authService'
import type { AuthResponse, LoginRequest, RegisterRequest, User } from '../types'

type AuthState = {
  user: User | null
  token: string | null
  isAuthenticated: boolean
  isLoading: boolean
  error: string | null
  initializeAuth: () => void
  login: (payload: LoginRequest) => Promise<void>
  register: (payload: RegisterRequest) => Promise<void>
  refreshUser: () => Promise<void>
  setShareEnabled: (shareEnabled: boolean) => Promise<void>
  logout: () => void
}

const ERROR_MESSAGES: Record<string, string> = {
  INVALID_CREDENTIALS: 'メールアドレスまたはパスワードが正しくありません',
  EMAIL_EXISTS: 'このメールアドレスはすでに使用されています',
}

/** ログイン失敗が続いて止められたときの案内（Retry-After から待ち時間を出す） */
const tooManyAttemptsMessage = (error: unknown) => {
  const seconds = isAxiosError(error) ? Number(error.response?.headers?.['retry-after']) : NaN
  const wait = Number.isFinite(seconds) && seconds > 0 ? `約 ${Math.ceil(seconds / 60)} 分後に` : 'しばらくしてから'
  return `ログインの失敗が続いたため、一時的にログインできません。${wait}もう一度お試しください`
}

const saveSession = ({ token, user }: AuthResponse) => {
  localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token)
  localStorage.setItem(STORAGE_KEYS.USER_INFO, JSON.stringify(user))
}

const clearSession = () => {
  localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN)
  localStorage.removeItem(STORAGE_KEYS.USER_INFO)
}

export const useAuthStore = create<AuthState>((set) => {
  const authenticate = async (request: () => Promise<AuthResponse>, fallback: string) => {
    set({ isLoading: true, error: null })
    try {
      const result = await request()
      saveSession(result)
      set({ user: result.user, token: result.token, isAuthenticated: true, isLoading: false })
    } catch (error) {
      const code = getErrorCode(error)
      set({
        error:
          code === 'TOO_MANY_ATTEMPTS'
            ? tooManyAttemptsMessage(error)
            : (code && ERROR_MESSAGES[code]) || getErrorMessage(error, fallback),
        isLoading: false,
      })
      throw error
    }
  }

  return {
    user: null,
    token: null,
    isAuthenticated: false,
    isLoading: false,
    error: null,

    initializeAuth: () => {
      const token = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN)
      const userInfo = localStorage.getItem(STORAGE_KEYS.USER_INFO)
      if (!token || !userInfo) return
      try {
        set({ token, user: JSON.parse(userInfo) as User, isAuthenticated: true })
      } catch {
        clearSession()
      }
    },

    login: (payload) => authenticate(() => authService.login(payload), 'ログインに失敗しました'),

    register: (payload) =>
      authenticate(() => authService.register(payload), 'アカウント作成に失敗しました'),

    refreshUser: async () => {
      const user = await authService.me()
      localStorage.setItem(STORAGE_KEYS.USER_INFO, JSON.stringify(user))
      set({ user })
    },

    setShareEnabled: async (shareEnabled) => {
      const user = await authService.updateSettings({ shareEnabled })
      localStorage.setItem(STORAGE_KEYS.USER_INFO, JSON.stringify(user))
      set({ user })
    },

    logout: () => {
      clearSession()
      set({ user: null, token: null, isAuthenticated: false, error: null })
    },
  }
})
