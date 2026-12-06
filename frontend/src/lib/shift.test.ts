import { describe, it, expect } from 'vitest'
import { sharePercent, expectedCash } from './shift'

describe('sharePercent', () => {
  it('computes a rounded percentage', () => {
    expect(sharePercent('25.00', '100.00')).toBe(25)
    expect(sharePercent(1, 3)).toBe(33.3)
  })

  it('returns 0 for zero totals in any string form instead of NaN', () => {
    expect(sharePercent('0.00', '0.00')).toBe(0)
    expect(sharePercent('0', '0')).toBe(0)
    expect(sharePercent('5', '0.00')).toBe(0)
  })

  it('returns 0 for invalid input', () => {
    expect(sharePercent('abc', '10')).toBe(0)
  })
})

describe('expectedCash', () => {
  const base = { opening_cash: '100.00', cash_sales: '50.00', total_expenses: '20.00', depot_amount: '10.00' }

  it('derives cash from shift totals while the shift is open', () => {
    expect(expectedCash({ ...base, closing_cash: null })).toBe(120)
  })

  it('prefers the counted closing cash', () => {
    expect(expectedCash({ ...base, closing_cash: '118.50' })).toBe(118.5)
  })
})
