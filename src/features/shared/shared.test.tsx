import { beforeEach, describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useSharedStore } from './store/sharedStore'
import { sharedService } from './services/sharedService'
import { MemberSelector } from './components/MemberSelector'
import { MemberRanking } from './components/MemberRanking'
import type { CombinedSummary, ShareableUser } from './types'

vi.mock('./services/sharedService', () => ({
  sharedService: { users: vi.fn(), summary: vi.fn(), entries: vi.fn() },
}))

const service = vi.mocked(sharedService)

const users: ShareableUser[] = [
  { id: 'a', name: 'Alice', isSelf: true },
  { id: 'b', name: 'Bob', isSelf: false },
  { id: 'c', name: 'Carol', isSelf: false },
]

const summary = (balance: number): CombinedSummary => ({
  month: '2026-12',
  spent: 0,
  recovered: balance,
  balance,
  users: [],
  daily: {},
  byItem: [],
})

describe('sharedStore', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    useSharedStore.getState().reset()
  })

  it('requests everyone when nothing is selected, then only the selected members', async () => {
    service.summary.mockResolvedValue(summary(0))
    await useSharedStore.getState().fetchSummary('2026-12')
    expect(service.summary).toHaveBeenLastCalledWith('2026-12', [])

    useSharedStore.getState().toggleUser('b')
    useSharedStore.getState().toggleUser('c')
    await useSharedStore.getState().fetchSummary('2026-12')
    expect(service.summary).toHaveBeenLastCalledWith('2026-12', ['b', 'c'])

    useSharedStore.getState().toggleUser('b')
    expect(useSharedStore.getState().selectedIds).toEqual(['c'])
    useSharedStore.getState().selectAll()
    expect(useSharedStore.getState().selectedIds).toEqual([])
  })

  it('drops selected members who stopped sharing', async () => {
    useSharedStore.setState({ selectedIds: ['b', 'gone'] })
    service.users.mockResolvedValue(users)
    await useSharedStore.getState().fetchUsers()
    expect(useSharedStore.getState().selectedIds).toEqual(['b'])
  })

  it('keeps the latest summary when responses arrive out of order', async () => {
    let resolveOld!: (v: CombinedSummary) => void
    service.summary.mockImplementationOnce(() => new Promise((r) => (resolveOld = r)))
    const old = useSharedStore.getState().fetchSummary('2026-11')
    service.summary.mockResolvedValueOnce(summary(500))
    await useSharedStore.getState().fetchSummary('2026-12')

    resolveOld(summary(-1))
    await old
    expect(useSharedStore.getState().summary?.balance).toBe(500)
  })
})

describe('MemberSelector', () => {
  it('shows 全員 as selected by default and toggles members', async () => {
    const onToggle = vi.fn()
    const onSelectAll = vi.fn()
    const { rerender } = render(
      <MemberSelector users={users} selectedIds={[]} onToggle={onToggle} onSelectAll={onSelectAll} />,
    )
    expect(screen.getByRole('button', { name: '全員' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: /Alice/ })).toHaveTextContent('（自分）')

    await userEvent.click(screen.getByRole('button', { name: 'Bob' }))
    expect(onToggle).toHaveBeenCalledWith('b')

    rerender(<MemberSelector users={users} selectedIds={['b']} onToggle={onToggle} onSelectAll={onSelectAll} />)
    expect(screen.getByRole('button', { name: '全員' })).toHaveAttribute('aria-pressed', 'false')
    expect(screen.getByRole('button', { name: 'Bob' })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: '全員' }))
    expect(onSelectAll).toHaveBeenCalled()
  })
})

describe('MemberRanking', () => {
  it('lists members with rank, recovery rate and balance', () => {
    render(
      <MemberRanking
        members={[
          { id: 'a', name: 'Alice', isSelf: true, count: 1, spent: 10000, recovered: 25000, balance: 15000 },
          { id: 'b', name: 'Bob', isSelf: false, count: 2, spent: 8000, recovered: 0, balance: -8000 },
        ]}
      />,
    )
    const rows = within(screen.getByRole('table', { name: 'メンバー別の収支' })).getAllByRole('row')
    expect(rows[1]).toHaveTextContent('1Alice1¥10,000¥25,000250%+¥15,000')
    expect(rows[2]).toHaveTextContent('2Bob2¥8,000¥00%-¥8,000')
  })
})
