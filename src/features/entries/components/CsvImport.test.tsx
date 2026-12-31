import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { CsvImport } from './CsvImport'
import { entriesService } from '../services/entriesService'

vi.mock('../services/entriesService', () => ({
  entriesService: { importCsv: vi.fn() },
}))
beforeEach(() => vi.resetAllMocks())

const upload = async (content: string) => {
  const file = new File([content], 'entries.csv', { type: 'text/csv' })
  Object.defineProperty(file, 'arrayBuffer', { value: async () => new TextEncoder().encode(content).buffer })
  const user = userEvent.setup()
  await user.click(screen.getByText('CSV 取り込み', { exact: true }))
  await user.upload(screen.getByLabelText('CSV ファイル'), file)
  fireEvent.submit(screen.getByRole('form', { name: 'CSV 取り込み' }))
}

it('uploads CSV and displays import/skip counts before refreshing the calendar', async () => {
  const refresh = vi.fn().mockResolvedValue(undefined)
  vi.mocked(entriesService.importCsv).mockResolvedValue({ imported: 1, skipped: 2, total: 3 })
  render(<CsvImport onImported={refresh} />)
  await upload('日付,機種\n2026/12/28,機種')
  expect(await screen.findByRole('status')).toHaveTextContent('1 件取り込み、2 件重複スキップ')
  expect(entriesService.importCsv).toHaveBeenCalledWith('日付,機種\n2026/12/28,機種')
  expect(refresh).toHaveBeenCalledOnce()
})

it('shows failed imports explicitly without refreshing or claiming success', async () => {
  const refresh = vi.fn()
  vi.mocked(entriesService.importCsv).mockRejectedValue(new Error('3 行目: 不正な日付'))
  render(<CsvImport onImported={refresh} />)
  await upload('invalid')
  expect(await screen.findByRole('alert')).toHaveTextContent('3 行目: 不正な日付')
  expect(screen.queryByRole('status')).not.toBeInTheDocument()
  expect(refresh).not.toHaveBeenCalled()
})
