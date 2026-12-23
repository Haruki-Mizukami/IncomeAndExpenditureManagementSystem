import axios, { isAxiosError } from 'axios'
import { API_BASE_URL, API_TIMEOUT, STORAGE_KEYS } from '@/shared/constants'

/**
 * 認証済み Axios インスタンス
 * - リクエスト時: localStorage の JWT を Authorization ヘッダーに付与
 * - 401 受信時: セッションを破棄して /login へ（認証ページ上では何もしない）
 */
export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: API_TIMEOUT,
  headers: { 'Content-Type': 'application/json' },
})

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const isAuthPage = ['/login', '/register'].some((p) => window.location.pathname.startsWith(p))
    if (isAxiosError(error) && error.response?.status === 401 && !isAuthPage) {
      localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN)
      localStorage.removeItem(STORAGE_KEYS.USER_INFO)
      window.location.href = '/login'
    }
    return Promise.reject(error)
  },
)

/** API エラーの code を取り出す */
export const getErrorCode = (error: unknown): string | undefined =>
  isAxiosError(error) ? error.response?.data?.error?.code : undefined

/** 表示用のエラーメッセージを取り出す */
export const getErrorMessage = (error: unknown, fallback: string): string => {
  if (isAxiosError(error)) {
    return error.response?.data?.error?.message ?? fallback
  }
  return error instanceof Error ? error.message : fallback
}
