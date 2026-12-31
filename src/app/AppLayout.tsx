import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useEntriesStore } from '@/features/entries/store/entriesStore'
import { useItemsStore } from '@/features/items/store/itemsStore'
import { useSharedStore } from '@/features/shared/store/sharedStore'
import { Button, ErrorMessage } from '@/shared/components'
import { getErrorMessage } from '@/shared/services/apiClient'

const Icon = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} className="h-6 w-6" aria-hidden="true">
    {children}
  </svg>
)

/** label: PC のヘッダー用、short: スマホの下部タブ用 */
const NAV_ITEMS = [
  {
    to: '/calendar',
    label: 'カレンダー',
    short: 'カレンダー',
    icon: (
      <Icon>
        <rect x="3.5" y="5" width="17" height="15" rx="2" />
        <path d="M3.5 9.5h17M8 3v4M16 3v4" />
      </Icon>
    ),
  },
  {
    to: '/shared',
    label: 'みんなの収支',
    short: 'みんな',
    icon: (
      <Icon>
        <circle cx="9" cy="8" r="3" />
        <path d="M3.5 19c.6-3 2.8-5 5.5-5s4.9 2 5.5 5" />
        <circle cx="17" cy="9" r="2.3" />
        <path d="M16 14.2c2.3.2 3.9 2 4.4 4.8" />
      </Icon>
    ),
  },
  {
    to: '/items',
    label: '項目',
    short: '項目',
    icon: (
      <Icon>
        <path d="M8 6.5h12M8 12h12M8 17.5h12" />
        <circle cx="4.5" cy="6.5" r="1" />
        <circle cx="4.5" cy="12" r="1" />
        <circle cx="4.5" cy="17.5" r="1" />
      </Icon>
    ),
  },
  {
    to: '/discord',
    label: 'Discord 連携',
    short: 'Discord',
    icon: (
      <Icon>
        <path d="M5 5.5h14a1.5 1.5 0 0 1 1.5 1.5v8.5A1.5 1.5 0 0 1 19 17h-8l-4.5 3.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5Z" />
        <path d="M8.5 11.2h.01M12 11.2h.01M15.5 11.2h.01" strokeLinecap="round" strokeWidth={2.6} />
      </Icon>
    ),
  },
]

const desktopNavClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-2 text-sm ${isActive ? 'bg-blue-50 font-medium text-blue-700' : 'text-slate-600 hover:bg-slate-100'}`

const mobileNavClass = ({ isActive }: { isActive: boolean }) =>
  `flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[11px] ${isActive ? 'font-medium text-blue-600' : 'text-slate-500'}`

/**
 * 画面全体のレイアウト。
 *   PC（md 以上）: 上部ヘッダーにメニュー
 *   スマホ: 上部はアプリ名とログアウトだけにし、メニューは画面下部のタブバーに置く
 */
export const AppLayout = () => {
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const refreshUser = useAuthStore((s) => s.refreshUser)
  const [authError, setAuthError] = useState<string | null>(null)
  const resetEntries = useEntriesStore((s) => s.reset)
  const resetItems = useItemsStore((s) => s.reset)
  const resetShared = useSharedStore((s) => s.reset)
  const navItems = user?.isAdmin ? [...NAV_ITEMS, {
    to: '/admin',
    label: '管理',
    short: '管理',
    icon: <Icon><path d="M12 3 4 6v6c0 4 8 9 8 9s8-5 8-9V6Z" /></Icon>,
  }] : NAV_ITEMS

  useEffect(() => {
    refreshUser().catch((error: unknown) => {
      setAuthError(getErrorMessage(error, 'ユーザー情報を確認できませんでした'))
    })
  }, [refreshUser])

  const handleLogout = () => {
    logout()
    // 別ユーザーでログインし直したときに前のデータを見せない
    resetEntries()
    resetItems()
    resetShared()
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2">
          <span className="mr-2 whitespace-nowrap font-bold">収支管理</span>
          <nav className="hidden gap-1 md:flex" aria-label="メインメニュー">
            {navItems.map((item) => (
              <NavLink key={item.to} to={item.to} className={desktopNavClass}>
                {item.label}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex min-w-0 items-center gap-2">
            <span className="truncate text-sm text-slate-500">{user?.name}</span>
            <Button variant="ghost" className="whitespace-nowrap" onClick={handleLogout}>
              ログアウト
            </Button>
          </div>
        </div>
      </header>

      {/* スマホでは下部タブバーの高さ分だけ余白を空ける */}
      <main className="mx-auto max-w-6xl px-3 pb-[calc(5rem+env(safe-area-inset-bottom))] pt-4 sm:px-4 md:pb-6 md:pt-6">
        <ErrorMessage message={authError} />
        <Outlet />
      </main>

      <nav
        className="fixed inset-x-0 bottom-0 z-20 flex border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
        aria-label="メインメニュー（スマホ）"
      >
        {navItems.map((item) => (
          <NavLink key={item.to} to={item.to} className={mobileNavClass}>
            {item.icon}
            {item.short}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
