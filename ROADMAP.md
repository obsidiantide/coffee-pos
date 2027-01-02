# Roadmap

## A. Core Features
- [x] Split-payment (cash + card) at checkout (validated in cents via `checkSplitPayment`)
- [x] Product search and favourites (pinned first, saved locally) on the POS screen
- [x] Low-stock indicators in admin menu (optional per-product stock, threshold, badge)
- [x] Decrement stock when an order is created (rejects orders above available stock)
- [x] Restore stock when an order is cancelled

## B. Test Coverage
- [x] Vitest setup, cart store and formatters
- [x] Auth store
- [x] Component tests for `ShiftManager` and `AddExpenseModal` (jsdom + Testing Library)
- [x] Component tests for `ShiftReportModal` (expected cash, difference, submit)
- [x] Backend: analytics utilities (pytest)
- [x] Backend: order model, pricing and preparation tracking (pytest)
- [x] Backend: order and report HTTP endpoints (permissions, scoping, totals)
- [x] Backend: shift and expense endpoints

## C. Architecture & Refactoring
- [x] Extract shared modal shell from the Shift* modals
- [x] Replace `any` in API error handling with a typed `getErrorMessage` helper
- [x] Use the shared `azn` formatter for shift amounts instead of inline `toFixed(2)`

## D. Performance & Polish
- [x] Route-level code splitting for admin pages
- [ ] Dark theme for the POS screen
- [x] Touch-friendly category tabs and search field on the POS screen (44px targets; rest of tablet layout still open)
