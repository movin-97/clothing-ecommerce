# Admin Order Date Filter Implementation Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Route:** `/admin/orders` (existing page enhanced — no separate Orders page created)  
**Timezone:** `Asia/Kolkata` (IST, UTC+05:30)  
**Date:** 2026-12-22

---

## 1. Files Created / Modified

| File | Change |
| :--- | :--- |
| [order-date-range.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/utils/order-date-range.ts) | New pure utility computing half-open `[startUtc, endUtc)` UTC bounds in `Asia/Kolkata` for `TODAY`, `YESTERDAY`, `THIS_WEEK` (Monday–Sunday), `THIS_MONTH` (1st–next 1st), and `CUSTOM`, plus `validateCustomDateRange()`. |
| [admin-order-service.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/services/admin-order-service.ts) | Added `fetchAdminOrderDateSummaries()` and extended `fetchAdminOrders()` with `datePreset`, `startDate`, `endDate`, and `customerType` (`ALL \| GUEST \| REGISTERED \| CLAIMED`) server-side PostgreSQL filters on `created_at`. |
| [page.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/admin/orders/page.tsx) | Added 4 clickable summary cards (`Today`, `Yesterday`, `This Week`, `This Month`), Order Date preset selector, Custom Date Range inputs with inline validation, and Customer Type filter. |

## 2. Date Boundary Semantics (`Asia/Kolkata`)

All intervals are half-open UTC queries on `orders.created_at` (never `orders.updated_at`):

```sql
created_at >= startUtc AND created_at < endUtc
```

- **Today:** `00:00 IST` today through `00:00 IST` tomorrow.
- **Yesterday:** `00:00 IST` yesterday through `00:00 IST` today.
- **This Week:** Monday `00:00 IST` through next Monday `00:00 IST`.
- **This Month:** 1st of current month `00:00 IST` through 1st of next month `00:00 IST`.
- **Custom Date Range:** `startDate 00:00 IST` through `(endDate + 1 day) 00:00 IST`; validates `startDate <= endDate`.

## 3. Summary Cards & Filter Composition

- Each summary card shows:
  - Date range label in `Asia/Kolkata`
  - Real server-side order count from `public.orders` (never abandoned carts or incomplete checkout sessions)
  - Collected paid amount (`payment_status = 'PAID'`) and paid order count clearly distinguished from total orders
- Clicking a card toggles that date filter on/off with clear visual active state (`aria-pressed`).
- Date filter composes server-side with `search`, `status`, `paymentStatus`, `customerType`, sorting (`created_at DESC`), and pagination. Changing any filter resets `page` to `1`.
- Realtime updates via `useRealtimeSync` refresh both the table and the date summaries.
