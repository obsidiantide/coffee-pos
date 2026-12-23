// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import ShiftReportModal from './ShiftReportModal'
import type { ShiftReport } from '@/types'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

const report: ShiftReport = {
  opening_cash: '100.00',
  total_sales: '300.00',
  cash_sales: '200.00',
  card_sales: '100.00',
  total_amount: '300.00',
  total_expenses: '30.00',
  depot_amount: '0.00',
  cash_remaining: '270.00',
  opened_at: '2026-01-01T08:00:00Z',
}

function setup(loading = false) {
  const onConfirm = vi.fn()
  const onClose = vi.fn()
  render(<ShiftReportModal report={report} onClose={onClose} onConfirm={onConfirm} loading={loading} />)
  const [depotInput, closingInput] = screen.getAllByPlaceholderText('0.00') as HTMLInputElement[]
  return { onConfirm, onClose, depotInput, closingInput }
}

describe('ShiftReportModal', () => {
  it('formats the report amounts with the AZN suffix', () => {
    setup()
    expect(screen.getAllByText('100.00 AZN')).toHaveLength(2)
    expect(screen.getAllByText('300.00 AZN').length).toBeGreaterThan(0)
    expect(screen.getByText('30.00 AZN')).toBeTruthy()
  })

  it('computes expected cash as opening + cash sales - expenses - depot', () => {
    const { depotInput } = setup()
    expect(screen.getByText('270.00 AZN')).toBeTruthy()

    fireEvent.change(depotInput, { target: { value: '70' } })
    expect(screen.getByText('200.00 AZN', { selector: '.text-green-700' })).toBeTruthy()
  })

  it('shows the difference only when actual cash deviates from expected', () => {
    const { closingInput } = setup()

    fireEvent.change(closingInput, { target: { value: '270' } })
    expect(screen.queryByText(/Разница/)).toBeNull()

    fireEvent.change(closingInput, { target: { value: '265.5' } })
    expect(screen.getByText('Разница: -4.50 AZN')).toBeTruthy()
  })

  it('submits closing cash and depot as numbers', () => {
    const { onConfirm, depotInput, closingInput } = setup()
    fireEvent.change(depotInput, { target: { value: '50' } })
    fireEvent.change(closingInput, { target: { value: '220' } })
    fireEvent.click(screen.getByRole('button', { name: 'Close Shift' }))

    expect(onConfirm).toHaveBeenCalledWith(220, 50)
  })

  it('disables both actions while the shift is closing', () => {
    setup(true)
    expect((screen.getByRole('button', { name: 'Closing...' }) as HTMLButtonElement).disabled).toBe(true)
    expect((screen.getByRole('button', { name: 'Cancel' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
