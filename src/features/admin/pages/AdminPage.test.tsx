import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { AdminPage } from './AdminPage'
import { adminService } from '../services/adminService'
import { useAuthStore } from '@/features/auth/store/authStore'
import { AppLayout } from '@/app/AppLayout'
import type { User } from '@/features/auth/types'

vi.mock('../services/adminService', () => ({
  adminService: { listUsers: vi.fn(), invite: vi.fn(), createUser: vi.fn(), updateUser: vi.fn() },
}))

const admin: User = {
  id: 'admin', name: '管理者', loginId: 'admin', isAdmin: true, discordLinked: false, createdAt: '',
}
const regular: User = { ...admin, id: 'regular', name: '一般ユーザー', loginId: 'regular', isAdmin: false }

beforeEach(() => {
  vi.resetAllMocks()
  useAuthStore.setState({ user: admin, isAuthenticated: true, refreshUser: vi.fn().mockResolvedValue(undefined) })
  vi.mocked(adminService.listUsers).mockResolvedValue([admin, regular])
})

describe('management UI', () => {
  it('shows management tabs only to administrators', () => {
    const { unmount } = render(<MemoryRouter><AppLayout /></MemoryRouter>)
    expect(screen.getAllByRole('link', { name: '管理' })).toHaveLength(2)
    unmount()
    useAuthStore.setState({ user: regular })
    render(<MemoryRouter><AppLayout /></MemoryRouter>)
    expect(screen.queryByRole('link', { name: '管理' })).not.toBeInTheDocument()
  })

  it('does not request management data for a regular user', () => {
    useAuthStore.setState({ user: regular })
    render(<MemoryRouter><AdminPage /></MemoryRouter>)
    expect(adminService.listUsers).not.toHaveBeenCalled()
    expect(screen.queryByRole('heading', { name: '管理' })).not.toBeInTheDocument()
  })

  it('issues an invite and directly creates a user', async () => {
    const user = userEvent.setup()
    vi.mocked(adminService.invite).mockResolvedValue({ url: 'https://example.com/register#secret', expiresAt: '2027-01-01T00:00:00Z' })
    vi.mocked(adminService.createUser).mockResolvedValue({ ...regular, id: 'created', loginId: 'created', name: '新規' })
    render(<MemoryRouter><AdminPage /></MemoryRouter>)
    await user.type(screen.getByLabelText('招待するログイン ID'), 'invited')
    await user.click(screen.getByRole('button', { name: '招待 URL を発行' }))
    expect(await screen.findByDisplayValue('https://example.com/register#secret')).toBeInTheDocument()
    expect(adminService.invite).toHaveBeenCalledWith('invited')
    await user.type(screen.getByLabelText('表示名'), '新規')
    await user.type(screen.getByLabelText('ログイン ID', { exact: true }), 'created')
    await user.type(screen.getByLabelText('初期パスワード（8文字以上）'), 'password123')
    await user.click(screen.getByRole('button', { name: '保存' }))
    await waitFor(() => expect(adminService.createUser).toHaveBeenCalledWith({
      name: '新規', loginId: 'created', password: 'password123', isAdmin: false,
    }))
    expect(await screen.findByRole('status')).toHaveTextContent('ユーザーを保存しました')
  })

  it('edits a user and omits an unchanged password', async () => {
    const user = userEvent.setup()
    vi.mocked(adminService.updateUser).mockResolvedValue({ ...regular, name: '変更後', isAdmin: true })
    render(<MemoryRouter><AdminPage /></MemoryRouter>)
    const buttons = await screen.findAllByRole('button', { name: '編集' })
    await user.click(buttons[1])
    await user.clear(screen.getByLabelText('表示名'))
    await user.type(screen.getByLabelText('表示名'), '変更後')
    await user.click(screen.getByLabelText('管理者権限'))
    await user.click(screen.getByRole('button', { name: '保存' }))
    await waitFor(() => expect(adminService.updateUser).toHaveBeenCalledWith('regular', {
      name: '変更後', loginId: 'regular', isAdmin: true,
    }))
  })
})
