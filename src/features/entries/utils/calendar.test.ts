import { describe, expect, it } from 'vitest'
import {
  buildMonthGrid,
  formatMonthLabel,
  formatSignedYen,
  formatCompactSignedYen,
  formatYen,
  recoveryRate,
  isValidMonth,
  shiftMonth,
  todayString,
} from './calendar'

describe('calendar utils', () => {
  it('builds a Sunday-start grid with padding', () => {
    // 2026-12-01 は火曜日、31 日まで
    const weeks = buildMonthGrid('2026-12')
    expect(weeks[0]).toEqual([null, null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'])
    expect(weeks.flat().filter(Boolean)).toHaveLength(31)
    expect(weeks.every((w) => w.length === 7)).toBe(true)
    expect(weeks.at(-1)).toContain('2026-12-31')
  })

  it('handles leap years', () => {
    expect(buildMonthGrid('2028-02').flat().filter(Boolean)).toHaveLength(29)
    expect(buildMonthGrid('2027-02').flat().filter(Boolean)).toHaveLength(28)
  })

  it('shifts months across years', () => {
    expect(shiftMonth('2026-12', 1)).toBe('2027-01')
    expect(shiftMonth('2026-01', -1)).toBe('2025-12')
    expect(shiftMonth('2026-05', -17)).toBe('2024-12')
  })

  it('validates months', () => {
    expect(isValidMonth('2026-12')).toBe(true)
    expect(isValidMonth('2026-13')).toBe(false)
    expect(isValidMonth('2026-1')).toBe(false)
    expect(isValidMonth(null)).toBe(false)
  })

  it('formats values', () => {
    expect(todayString(new Date(2026, 11, 3))).toBe('2026-12-03')
    expect(formatMonthLabel('2026-03')).toBe('2026年3月')
    expect(formatYen(1234567)).toBe('¥1,234,567')
    expect(formatSignedYen(-500)).toBe('-¥500')
    expect(formatSignedYen(0)).toBe('+¥0')
    expect(recoveryRate(0, 100)).toBeNull()
    expect(recoveryRate(3000, 1000)).toBe(33.3)
  })

  it('formats compact amounts for small screens', () => {
    expect(formatCompactSignedYen(0)).toBe('±0')
    expect(formatCompactSignedYen(980)).toBe('+980')
    expect(formatCompactSignedYen(15000)).toBe('+1.5万')
    expect(formatCompactSignedYen(-118500)).toBe('-11.9万')
    expect(formatCompactSignedYen(1500000)).toBe('+150万')
  })
})
