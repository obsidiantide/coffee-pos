import type { Product } from '@/types'

/**
 * Converts the value of a stock input to the API payload:
 * empty string means "not tracked" (null); invalid or negative input is rejected as null too.
 */
export function parseStockInput(raw: string): number | null {
  const trimmed = raw.trim()
  if (trimmed === '') return null
  const n = Number(trimmed)
  return Number.isInteger(n) && n >= 0 ? n : null
}

/** Badge text for a low-stock product: "Out of stock" or "Low: N left". */
export function stockLabel(product: Pick<Product, 'stock_quantity'>): string {
  const qty = product.stock_quantity
  if (qty == null) return ''
  return qty === 0 ? 'Out of stock' : `Low: ${qty} left`
}
