// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import AddExpenseModal from './AddExpenseModal'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function fill(description: string, amount: string) {
  fireEvent.change(screen.getByPlaceholderText(/coffee beans/i), { target: { value: description } })
  fireEvent.change(screen.getByPlaceholderText('0.00'), { target: { value: amount } })
}

describe('AddExpenseModal', () => {
  it('submits a trimmed description and numeric amount', () => {
    const onSave = vi.fn()
    render(<AddExpenseModal onClose={vi.fn()} onSave={onSave} />)

    fill('  Milk  ', '12.50')
    fireEvent.click(screen.getByRole('button', { name: 'Add Expense' }))

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(onSave).toHaveBeenCalledWith('Milk', 12.5)
  })

  it('alerts and does not save when the amount is zero', () => {
    const onSave = vi.fn()
    const alertSpy = vi.fn()
    vi.stubGlobal('alert', alertSpy)
    render(<AddExpenseModal onClose={vi.fn()} onSave={onSave} />)

    fill('Milk', '0')
    fireEvent.submit(screen.getByRole('button', { name: 'Add Expense' }).closest('form')!)

    expect(onSave).not.toHaveBeenCalled()
    expect(alertSpy).toHaveBeenCalledTimes(1)
  })

  it('closes on Cancel, the close button and Escape', () => {
    const onClose = vi.fn()
    render(<AddExpenseModal onClose={onClose} onSave={vi.fn()} />)

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
    fireEvent.click(screen.getByRole('button', { name: 'Close' }))
    fireEvent.keyDown(window, { key: 'Escape' })

    expect(onClose).toHaveBeenCalledTimes(3)
  })

  it('disables the actions and shows progress while loading', () => {
    render(<AddExpenseModal onClose={vi.fn()} onSave={vi.fn()} loading />)

    expect(screen.getByRole('button', { name: 'Cancel' })).toHaveProperty('disabled', true)
    expect(screen.getByRole('button', { name: /Adding/ })).toHaveProperty('disabled', true)
  })
})
