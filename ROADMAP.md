# Roadmap

## A. Core Features
- [ ] Split-payment (cash + card) at checkout
- [x] Product search and favourites (pinned first, saved locally) on the POS screen
- [ ] Low-stock indicators in admin menu

## B. Test Coverage
- [x] Vitest setup, cart store and formatters
- [x] Auth store
- [ ] Component tests for `ShiftManager` (`AddExpenseModal` done, jsdom + Testing Library set up)
- [x] Backend: analytics utilities (pytest)
- [x] Backend: order model, pricing and preparation tracking (pytest; HTTP endpoints still open)

## C. Architecture & Refactoring
- [x] Extract shared modal shell from the Shift* modals
- [x] Replace `any` in API error handling with a typed `getErrorMessage` helper

## D. Performance & Polish
- [x] Route-level code splitting for admin pages
- [ ] Dark theme for the POS screen
- [x] Touch-friendly category tabs and search field on the POS screen (44px targets; rest of tablet layout still open)
