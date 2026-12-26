import { describe, expect, it } from 'vitest'
import { parseStockInput, stockLabel } from './stock'

describe('parseStockInput', () => {
  it('treats empty input as not tracked', () => {
    expect(parseStockInput('')).toBeNull()
    expect(parseStockInput('   ')).toBeNull()
  })

  it('parses non-negative integers', () => {
    expect(parseStockInput('0')).toBe(0)
    expect(parseStockInput(' 12 ')).toBe(12)
  })

  it('rejects negatives, decimals and garbage', () => {
    expect(parseStockInput('-1')).toBeNull()
    expect(parseStockInput('2.5')).toBeNull()
    expect(parseStockInput('abc')).toBeNull()
  })
})

describe('stockLabel', () => {
  it('describes out-of-stock and low-stock products', () => {
    expect(stockLabel({ stock_quantity: 0 })).toBe('Out of stock')
    expect(stockLabel({ stock_quantity: 3 })).toBe('Low: 3 left')
  })

  it('is empty for untracked products', () => {
    expect(stockLabel({ stock_quantity: null })).toBe('')
    expect(stockLabel({})).toBe('')
  })
})
