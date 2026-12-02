// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/lib/api', () => ({ api: { get, post } }))

import ShiftManager from './ShiftManager'

const shift = {
  id: 7,
  user: 1,
  opened_at: '2026-01-01T08:00:00Z',
  opening_cash: '0.00',
  total_sales: '120.5',
  cash_sales: '80',
  card_sales: '40.5',
  total_expenses: '0',
  depot_amount: '0',
  is_active: true,
}

beforeEach(() => {
  get.mockReset()
  post.mockReset()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('ShiftManager', () => {
  it('offers to open a shift when none is active', async () => {
    get.mockRejectedValueOnce({ response: { status: 404 } })
    render(<ShiftManager />)

    expect(await screen.findByText('No Active Shift')).toBeTruthy()
    expect(get).toHaveBeenCalledWith('/shifts/active/')
  })

  it('opens a shift and shows its sales summary', async () => {
    get.mockRejectedValueOnce({ response: { status: 404 } })
    post.mockResolvedValueOnce({ data: shift })
    render(<ShiftManager />)

    fireEvent.click(await screen.findByRole('button', { name: 'Open Shift' }))

    expect(await screen.findByText('Shift Active')).toBeTruthy()
    expect(post).toHaveBeenCalledWith('/shifts/', { opening_cash: 0 })
    expect(screen.getByText('120.50 AZN')).toBeTruthy()
    expect(screen.getByText('80.00 AZN')).toBeTruthy()
    expect(screen.getByText('40.50 AZN')).toBeTruthy()
  })

  it('alerts when opening a shift fails and stays on the empty state', async () => {
    const alertSpy = vi.fn()
    vi.stubGlobal('alert', alertSpy)
    get.mockRejectedValueOnce({ response: { status: 404 } })
    post.mockRejectedValueOnce(new Error('boom'))
    render(<ShiftManager />)

    fireEvent.click(await screen.findByRole('button', { name: 'Open Shift' }))

    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Failed to open shift'))
    expect(screen.getByText('No Active Shift')).toBeTruthy()
  })

  it('posts the expense and reloads the active shift', async () => {
    get.mockResolvedValueOnce({ data: shift })
    post.mockResolvedValueOnce({ data: {} })
    get.mockResolvedValueOnce({ data: { ...shift, total_expenses: '5' } })
    render(<ShiftManager />)

    fireEvent.click(await screen.findByRole('button', { name: /Add Expense/ }))
    fireEvent.change(screen.getByPlaceholderText(/coffee beans/i), { target: { value: 'Milk' } })
    fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: '5' } })
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Add Expense' }))

    await waitFor(() => expect(post).toHaveBeenCalledWith('/expenses/', { description: 'Milk', amount: 5 }))
    await waitFor(() => expect(get).toHaveBeenCalledTimes(2))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('loads the shift report when closing the shift', async () => {
    get.mockResolvedValueOnce({ data: shift })
    get.mockRejectedValueOnce(new Error('no report'))
    const alertSpy = vi.fn()
    vi.stubGlobal('alert', alertSpy)
    render(<ShiftManager />)

    fireEvent.click(await screen.findByRole('button', { name: 'Close Shift' }))

    await waitFor(() => expect(get).toHaveBeenCalledWith('/shifts/7/report/'))
    await waitFor(() => expect(alertSpy).toHaveBeenCalledWith('Failed to load shift report'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })
})
