import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useEntriesStore } from './entriesStore'
import { entriesService } from '../services/entriesService'
import type { Entry, MonthlySummary } from '../types'

vi.mock('../services/entriesService', () => ({
  entriesService: {
    list: vi.fn(),
    summary: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}))

const service = vi.mocked(entriesService)

const entry: Entry = {
  id: '1',
  item: 'A店',
  spent: 10000,
  recovered: 25000,
  balance: 15000,
  memo: '',
  date: '2026-12-01',
  source: 'web',
  createdAt: '2026-12-01T00:00:00Z',
}

const summary = (month: string): MonthlySummary => ({
  month,
  spent: 10000,
  recovered: 25000,
  balance: 15000,
  daily: { [`${month}-01`]: { spent: 10000, recovered: 25000, balance: 15000 } },
  byItem: [],
})

describe('entriesStore', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    useEntriesStore.getState().reset()
  })

  it('fetches entries and summary for a month', async () => {
    service.list.mockResolvedValue([entry])
    service.summary.mockResolvedValue(summary('2026-12'))

    await useEntriesStore.getState().fetchMonth('2026-12')

    const state = useEntriesStore.getState()
    expect(service.list).toHaveBeenCalledWith('2026-12')
    expect(state.entries).toEqual([entry])
    expect(state.summary?.balance).toBe(15000)
    expect(state.isLoading).toBe(false)
  })

  it('ignores stale responses after switching months', async () => {
    let resolveOld!: (v: Entry[]) => void
    service.list.mockImplementationOnce(() => new Promise((r) => (resolveOld = r)))
    service.summary.mockResolvedValueOnce(summary('2026-11'))
    const old = useEntriesStore.getState().fetchMonth('2026-11')

    service.list.mockResolvedValueOnce([entry])
    service.summary.mockResolvedValueOnce(summary('2026-12'))
    await useEntriesStore.getState().fetchMonth('2026-12')

    resolveOld([])
    await old
    expect(useEntriesStore.getState().summary?.month).toBe('2026-12')
    expect(useEntriesStore.getState().entries).toEqual([entry])
  })

  it('refetches the current month after creating', async () => {
    service.list.mockResolvedValue([])
    service.summary.mockResolvedValue(summary('2026-12'))
    await useEntriesStore.getState().fetchMonth('2026-12')
    service.create.mockResolvedValue(entry)

    await useEntriesStore.getState().createEntry({
      item: 'A店',
      spent: 10000,
      recovered: 25000,
      memo: '',
      date: '2026-12-01',
    })

    expect(service.create).toHaveBeenCalledOnce()
    expect(service.list).toHaveBeenCalledTimes(2)
  })

  it('stores an error message when a mutation fails', async () => {
    service.remove.mockRejectedValue(new Error('boom'))
    await expect(useEntriesStore.getState().deleteEntry('1')).rejects.toThrow('boom')
    expect(useEntriesStore.getState().error).toBe('boom')
  })
})
