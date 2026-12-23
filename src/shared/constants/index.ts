export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? '/api'
export const API_TIMEOUT = 10_000

export const STORAGE_KEYS = {
  AUTH_TOKEN: 'iem.authToken',
  USER_INFO: 'iem.user',
} as const

/** カテゴリ定義（backend/src/constants/categories.js と揃えること） */
export const CATEGORIES = {
  expense: ['食費', '日用品', '交通費', '住居', '水道光熱費', '通信費', '娯楽', '医療', '交際費', '衣服', '教育', 'その他'],
  income: ['給与', '賞与', '副業', '臨時収入', 'その他'],
} as const
