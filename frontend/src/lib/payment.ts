export type SplitCheck =
  | { ok: true; cash: number; card: number }
  | { ok: false; reason: 'negative' | 'mismatch' }

const toCents = (value: number) => Math.round(value * 100)

/**
 * Validates a cash + card split against the order total.
 * Amounts are compared in cents so that values like 0.1 + 0.2 match 0.3.
 * Negative or non-finite amounts are rejected.
 */
export function checkSplitPayment(cash: number, card: number, total: number): SplitCheck {
  if (![cash, card, total].every(Number.isFinite) || cash < 0 || card < 0) {
    return { ok: false, reason: 'negative' }
  }
  if (toCents(cash) + toCents(card) !== toCents(total)) {
    return { ok: false, reason: 'mismatch' }
  }
  return { ok: true, cash: toCents(cash) / 100, card: toCents(card) / 100 }
}
