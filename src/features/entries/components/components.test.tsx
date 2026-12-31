import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { Item } from '@/features/items/types'
import { CalendarGrid } from './CalendarGrid'
import { EntryForm } from './EntryForm'

const items: Item[] = [
  { id: '1', name: 'A店', useCount: 3, createdAt: '' },
  { id: '2', name: 'B店', useCount: 1, createdAt: '' },
]

describe('CalendarGrid', () => {
  it('shows daily balance with spent/recovered and selects a date', async () => {
    const onSelect = vi.fn()
    render(
      <CalendarGrid
        month="2026-12"
        daily={{
          '2026-12-24': { spent: 10000, recovered: 25000, balance: 15000 },
          '2026-12-25': { spent: 8000, recovered: 0, balance: -8000 },
        }}
        selectedDate="2026-12-01"
        today="2026-12-23"
        onSelectDate={onSelect}
      />,
    )

    const cell = screen.getByRole('gridcell', { name: '2026-12-24' })
    expect(within(cell).getByText('+¥15,000')).toHaveClass('text-green-600')
    expect(within(cell).getByText('使 ¥10,000')).toBeInTheDocument()
    expect(within(cell).getByText('回 ¥25,000')).toBeInTheDocument()
    expect(within(screen.getByRole('gridcell', { name: '2026-12-25' })).getByText('-¥8,000')).toHaveClass('text-red-600')
    expect(screen.getAllByRole('gridcell')).toHaveLength(31)

    await userEvent.click(cell)
    expect(onSelect).toHaveBeenCalledWith('2026-12-24')
  })
})

describe('EntryForm', () => {
  it('edits long imported machine names without truncating or offering to register them as an item', async () => {
    const item = '機'.repeat(31)
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<EntryForm date="2026-12-28" items={[]} onSubmit={onSubmit} initial={{
      id: 'csv', item, spent: 7000, recovered: 28000, balance: 21000,
      memo: '', date: '2026-12-28', source: 'csv', createdAt: '',
    }} />)
    expect(screen.getByLabelText('項目')).toHaveValue(item)
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('メモ'), '編集')
    await userEvent.click(screen.getByRole('button', { name: '更新' }))
    expect(onSubmit).toHaveBeenCalledWith(
      { item, spent: 7000, recovered: 28000, memo: '編集', date: '2026-12-28' },
      { saveItem: false },
    )
  })

  it('keeps a missing CSV item null when editing other fields', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<EntryForm date="2026-12-28" items={[]} onSubmit={onSubmit} initial={{
      id: 'csv', item: null, spent: 7000, recovered: 28000, balance: 21000,
      memo: '', date: '2026-12-28', source: 'csv', createdAt: '',
    }} />)
    await userEvent.type(screen.getByLabelText('メモ'), '編集')
    await userEvent.click(screen.getByRole('button', { name: '更新' }))
    expect(onSubmit).toHaveBeenCalledWith(
      { item: null, spent: 7000, recovered: 28000, memo: '編集', date: '2026-12-28' },
      { saveItem: false },
    )
  })

  it('fills the item from a registered item and submits spent/recovered', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<EntryForm date="2026-12-24" items={items} onSubmit={onSubmit} />)

    await userEvent.click(screen.getByRole('button', { name: 'B店' }))
    expect(screen.getByLabelText('項目')).toHaveValue('B店')
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('使用金額（円）'), '10000')
    await userEvent.type(screen.getByLabelText('回収金額（円）'), '4000')
    expect(screen.getByText('-¥6,000')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: '追加' }))

    expect(onSubmit).toHaveBeenCalledWith(
      { item: 'B店', spent: 10000, recovered: 4000, memo: '', date: '2026-12-24' },
      { saveItem: false },
    )
    expect(screen.getByLabelText('項目')).toHaveValue('')
  })

  it('accepts a free-text item and offers to register it', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<EntryForm date="2026-12-24" items={items} onSubmit={onSubmit} />)

    await userEvent.type(screen.getByLabelText('項目'), '新しい店')
    await userEvent.click(screen.getByRole('checkbox', { name: /「新しい店」をよく使う項目に登録する/ }))
    await userEvent.type(screen.getByLabelText('回収金額（円）'), '3000')
    await userEvent.click(screen.getByRole('button', { name: '追加' }))

    expect(onSubmit).toHaveBeenCalledWith(
      { item: '新しい店', spent: 0, recovered: 3000, memo: '', date: '2026-12-24' },
      { saveItem: true },
    )
  })

  it('requires spent or recovered', async () => {
    const onSubmit = vi.fn()
    render(<EntryForm date="2026-12-24" items={[]} onSubmit={onSubmit} />)

    await userEvent.type(screen.getByLabelText('項目'), 'A店')
    await userEvent.click(screen.getByRole('button', { name: '追加' }))

    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('使用金額か回収金額')
  })
})
