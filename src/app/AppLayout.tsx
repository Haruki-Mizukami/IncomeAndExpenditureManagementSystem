import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuthStore } from '@/features/auth/store/authStore'
import { useEntriesStore } from '@/features/entries/store/entriesStore'
import { useItemsStore } from '@/features/items/store/itemsStore'
import { useSharedStore } from '@/features/shared/store/sharedStore'
import { Button } from '@/shared/components'

const navClass = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-2 text-sm ${isActive ? 'bg-blue-50 font-medium text-blue-700' : 'text-slate-600 hover:bg-slate-100'}`

export const AppLayout = () => {
  const navigate = useNavigate()
  const { user, logout } = useAuthStore()
  const resetEntries = useEntriesStore((s) => s.reset)
  const resetItems = useItemsStore((s) => s.reset)
  const resetShared = useSharedStore((s) => s.reset)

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
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2">
          <span className="mr-2 font-bold">収支管理</span>
          <nav className="flex flex-wrap gap-1">
            <NavLink to="/calendar" className={navClass}>
              カレンダー
            </NavLink>
            <NavLink to="/shared" className={navClass}>
              みんなの収支
            </NavLink>
            <NavLink to="/items" className={navClass}>
              項目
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
