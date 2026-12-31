import { createBrowserRouter, Navigate } from 'react-router-dom'
import { LoginPage, RegisterPage } from '@/features/auth/pages/AuthForm'
import { CalendarPage } from '@/features/entries/pages/CalendarPage'
import { ItemsPage } from '@/features/items/pages/ItemsPage'
import { SharedPage } from '@/features/shared/pages/SharedPage'
import { DiscordLinkPage } from '@/features/discord/pages/DiscordLinkPage'
import { AppLayout } from './AppLayout'
import { ProtectedRoute } from './ProtectedRoute'
import { AdminPage } from '@/features/admin/pages/AdminPage'

/**
 * 公開: /login, /register（招待 URL: /register#トークン）
 * 保護: /calendar（?month=YYYY-MM）, /shared（?month=YYYY-MM）, /items, /discord
 */
export const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <Navigate to="/calendar" replace /> },
      { path: 'calendar', element: <CalendarPage /> },
      { path: 'shared', element: <SharedPage /> },
      { path: 'items', element: <ItemsPage /> },
      { path: 'discord', element: <DiscordLinkPage /> },
      { path: 'admin', element: <AdminPage /> },
      { path: '*', element: <Navigate to="/calendar" replace /> },
    ],
  },
])
