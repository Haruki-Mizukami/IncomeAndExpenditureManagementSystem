import { createBrowserRouter, Navigate } from 'react-router-dom'
import { LoginPage, RegisterPage } from '@/features/auth/pages/AuthForm'
import { CalendarPage } from '@/features/transactions/pages/CalendarPage'
import { DiscordLinkPage } from '@/features/discord/pages/DiscordLinkPage'
import { AppLayout } from './AppLayout'
import { ProtectedRoute } from './ProtectedRoute'

/**
 * 公開: /login, /register
 * 保護: /calendar（?month=YYYY-MM）, /discord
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
      { path: 'discord', element: <DiscordLinkPage /> },
      { path: '*', element: <Navigate to="/calendar" replace /> },
    ],
  },
])
