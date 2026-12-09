import { describe, expect, it } from 'vitest'
import { checkSplitPayment } from './payment'

describe('checkSplitPayment', () => {
  it('accepts amounts that add up to the total', () => {
    expect(checkSplitPayment(4, 6, 10)).toEqual({ ok: true, cash: 4, card: 6 })
  })

  it('is not fooled by floating point sums', () => {
    expect(0.1 + 0.2 === 0.3).toBe(false)
    expect(checkSplitPayment(0.1, 0.2, 0.3)).toEqual({ ok: true, cash: 0.1, card: 0.2 })
    expect(checkSplitPayment(7.1, 2.2, 9.3).ok).toBe(true)
  })

  it('rejects sums that differ from the total', () => {
    expect(checkSplitPayment(4, 5, 10)).toEqual({ ok: false, reason: 'mismatch' })
    expect(checkSplitPayment(0, 0, 10)).toEqual({ ok: false, reason: 'mismatch' })
  })

  it('rejects negative amounts that cancel out', () => {
    expect(checkSplitPayment(-5, 15, 10)).toEqual({ ok: false, reason: 'negative' })
    expect(checkSplitPayment(15, -5, 10)).toEqual({ ok: false, reason: 'negative' })
  })

  it('rejects NaN and infinity', () => {
    expect(checkSplitPayment(NaN, 10, 10).ok).toBe(false)
    expect(checkSplitPayment(Infinity, 0, Infinity).ok).toBe(false)
  })

  it('allows a one-sided split', () => {
    expect(checkSplitPayment(0, 12.5, 12.5)).toEqual({ ok: true, cash: 0, card: 12.5 })
  })
})
