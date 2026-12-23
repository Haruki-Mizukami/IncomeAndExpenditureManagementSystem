import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useTransactionsStore } from './transactionsStore'
import { transactionsService } from '../services/transactionsService'
import type { MonthlySummary, Transaction } from '../types'

vi.mock('../services/transactionsService', () => ({
  transactionsService: {
    list: vi.fn(),
    summary: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}))

const service = vi.mocked(transactionsService)

const tx: Transaction = {
  id: '1',
  type: 'expense',
  amount: 1200,
  category: '食費',
  memo: '',
  date: '2026-12-01',
  source: 'web',
  createdAt: '2026-12-01T00:00:00Z',
}

const summary = (month: string): MonthlySummary => ({
  month,
  income: 0,
  expense: 1200,
  balance: -1200,
  daily: { [`${month}-01`]: { income: 0, expense: 1200 } },
  byCategory: [],
})

describe('transactionsStore', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    useTransactionsStore.getState().reset()
  })

  it('fetches transactions and summary for a month', async () => {
    service.list.mockResolvedValue([tx])
    service.summary.mockResolvedValue(summary('2026-12'))

    await useTransactionsStore.getState().fetchMonth('2026-12')

    const state = useTransactionsStore.getState()
    expect(service.list).toHaveBeenCalledWith('2026-12')
    expect(state.transactions).toEqual([tx])
    expect(state.summary?.expense).toBe(1200)
    expect(state.isLoading).toBe(false)
  })

  it('ignores stale responses after switching months', async () => {
    let resolveOld!: (v: Transaction[]) => void
    service.list.mockImplementationOnce(() => new Promise((r) => (resolveOld = r)))
    service.summary.mockResolvedValueOnce(summary('2026-11'))
    const old = useTransactionsStore.getState().fetchMonth('2026-11')

    service.list.mockResolvedValueOnce([tx])
    service.summary.mockResolvedValueOnce(summary('2026-12'))
    await useTransactionsStore.getState().fetchMonth('2026-12')

    resolveOld([])
    await old
    expect(useTransactionsStore.getState().summary?.month).toBe('2026-12')
    expect(useTransactionsStore.getState().transactions).toEqual([tx])
  })

  it('refetches the current month after creating', async () => {
    service.list.mockResolvedValue([])
    service.summary.mockResolvedValue(summary('2026-12'))
    await useTransactionsStore.getState().fetchMonth('2026-12')
    service.create.mockResolvedValue(tx)

    await useTransactionsStore.getState().createTransaction({
      type: 'expense',
      amount: 1200,
      category: '食費',
      memo: '',
      date: '2026-12-01',
    })

    expect(service.create).toHaveBeenCalledOnce()
    expect(service.list).toHaveBeenCalledTimes(2)
  })

  it('stores an error message when a mutation fails', async () => {
    service.remove.mockRejectedValue(new Error('boom'))
    await expect(useTransactionsStore.getState().deleteTransaction('1')).rejects.toThrow('boom')
    expect(useTransactionsStore.getState().error).toBe('boom')
  })
})
