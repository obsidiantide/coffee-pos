import type { Shift } from '@/types'

/** Percentage share of `part` in `total`, rounded to one decimal; 0 when total is not positive. */
export function sharePercent(part: string | number, total: string | number): number {
  const p = Number(part)
  const t = Number(total)
  if (!Number.isFinite(p) || !Number.isFinite(t) || t <= 0) return 0
  return Math.round((p / t) * 1000) / 10
}

/** Cash expected in the drawer: the counted closing cash if present, otherwise computed from the shift totals. */
export function expectedCash(shift: Pick<Shift, 'closing_cash' | 'opening_cash' | 'cash_sales' | 'total_expenses' | 'depot_amount'>): number {
  if (shift.closing_cash) return Number(shift.closing_cash)
  return Number(shift.opening_cash) + Number(shift.cash_sales) - Number(shift.total_expenses) - Number(shift.depot_amount)
}
