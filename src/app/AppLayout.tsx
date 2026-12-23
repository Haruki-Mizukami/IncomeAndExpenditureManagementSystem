import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useTransactionsStore } from '@/features/transactions/store/transactionsStore'
import { Button } from '@/shared/components'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-2 text-sm ${isActive ? 'bg-blue-50 font-medium text-blue-700' : 'text-slate-600 hover:bg-slate-100'}`

export const AppLayout = () => {
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const resetTransactions = useTransactionsStore((s) => s.reset)

  const handleLogout = () => {
    logout()
    resetTransactions() // 別ユーザーでログインし直したときに前のデータを見せない
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-screen">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2">
          <span className="mr-2 font-bold">収支管理</span>
          <nav className="flex gap-1">
            <NavLink to="/calendar" className={navClass}>
              カレンダー
            </NavLink>
            <NavLink to="/discord" className={navClass}>
              Discord 連携
            </NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-sm text-slate-500 sm:inline">{user?.name}</span>
            <Button variant="ghost" onClick={handleLogout}>
              ログアウト
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-6">
        <Outlet />
      </main>
    </div>
  )
}
