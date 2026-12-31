import { AxiosError, AxiosHeaders } from 'axios'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RegisterPage } from './AuthForm'
import { authService } from '../services/authService'
import { useAuthStore } from '../store/authStore'

vi.mock('../services/authService', () => ({
  authService: { login: vi.fn(), invite: vi.fn(), register: vi.fn(), me: vi.fn() },
}))

const service = vi.mocked(authService)

const renderAt = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/calendar" element={<p>カレンダー</p>} />
      </Routes>
    </MemoryRouter>,
  )

describe('RegisterPage', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    useAuthStore.getState().logout()
  })

  it('shows the invited ID and registers with the token in the URL', async () => {
    service.invite.mockResolvedValue({ loginId: 'taro', expiresAt: '' })
    service.register.mockResolvedValue({
      token: 'jwt',
      user: { id: 'u1', name: '太郎', loginId: 'taro', isAdmin: false, discordLinked: false, createdAt: '' },
    })
    renderAt('/register#secret')

    expect(await screen.findByDisplayValue('taro')).toHaveAttribute('readonly')
    await userEvent.type(screen.getByLabelText('名前'), '太郎')
    await userEvent.type(screen.getByLabelText(/パスワード/), 'password123')
    await userEvent.click(screen.getByRole('button', { name: '登録する' }))

    expect(await screen.findByText('カレンダー')).toBeInTheDocument()
    expect(service.invite).toHaveBeenCalledWith('secret')
    expect(service.register).toHaveBeenCalledWith({ token: 'secret', name: '太郎', password: 'password123' })
  })

  it('hides the form when the invite is invalid', async () => {
    service.invite.mockRejectedValue(
      new AxiosError('Request failed', '400', undefined, undefined, {
        status: 400,
        statusText: 'Bad Request',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { error: { code: 'INVALID_INVITE', message: 'Invite is invalid or expired' } },
      }),
    )
    renderAt('/register')

    expect(await screen.findByRole('alert')).toHaveTextContent('管理者に再発行を依頼')
    expect(screen.queryByRole('button', { name: '登録する' })).not.toBeInTheDocument()
  })
})
