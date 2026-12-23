import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router-dom'
import { router } from './app/router'
import { useAuthStore } from './features/auth/store/authStore'
import './index.css'

// 描画前に localStorage からセッションを復元する（ProtectedRoute の誤リダイレクト防止）
useAuthStore.getState().initializeAuth()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
)
