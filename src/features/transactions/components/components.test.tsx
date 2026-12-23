import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CalendarGrid } from './CalendarGrid'
import { TransactionForm } from './TransactionForm'

describe('CalendarGrid', () => {
  it('shows daily totals and selects a date', async () => {
    const onSelect = vi.fn()
    render(
      <CalendarGrid
        month="2026-12"
        daily={{ '2026-12-24': { income: 5000, expense: 1200 } }}
        selectedDate="2026-12-01"
        today="2026-12-23"
        onSelectDate={onSelect}
      />,
    )

    const cell = screen.getByRole('gridcell', { name: '2026-12-24' })
    expect(within(cell).getByText('+¥5,000')).toBeInTheDocument()
    expect(within(cell).getByText('-¥1,200')).toBeInTheDocument()
    expect(screen.getAllByRole('gridcell')).toHaveLength(31)
    expect(screen.getByRole('gridcell', { name: '2026-12-01' })).toHaveAttribute('aria-selected', 'true')

    await userEvent.click(cell)
    expect(onSelect).toHaveBeenCalledWith('2026-12-24')
  })
})

describe('TransactionForm', () => {
  it('submits an income entry with income categories', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<TransactionForm date="2026-12-24" onSubmit={onSubmit} />)

    await userEvent.click(screen.getByRole('radio', { name: '収入' }))
    await userEvent.type(screen.getByLabelText('金額（円）'), '250000')
    await userEvent.selectOptions(screen.getByLabelText('カテゴリ'), '賞与')
    await userEvent.type(screen.getByLabelText('メモ'), '冬のボーナス')
    await userEvent.click(screen.getByRole('button', { name: '追加' }))

    expect(onSubmit).toHaveBeenCalledWith({
      type: 'income',
      amount: 250000,
      category: '賞与',
      memo: '冬のボーナス',
      date: '2026-12-24',
    })
    expect(screen.getByLabelText('金額（円）')).toHaveValue(null)
  })
})
