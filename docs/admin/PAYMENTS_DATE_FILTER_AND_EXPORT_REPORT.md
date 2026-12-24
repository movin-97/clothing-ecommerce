# Payments Date Filter & Complete Export Report — Elavin Fashion Hub

**Date:** 2026-12-24
**Scope:** `/admin/payments`

## 1. Shared Date Filtering (`Asia/Kolkata`)
Added the exact same shared [AdminDateRangeFilter.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/components/admin/AdminDateRangeFilter.tsx) component to `/admin/payments`:
- Presets: **All Dates**, **Today**, **Yesterday**, **This Week**, **This Month**, **This Year**, **Custom Date Range**.
- Date basis clearly labelled: **Payment Date (IST)**.
- Extended `fetchAdminPayments()` in [admin-finance-service.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/services/admin-finance-service.ts) to filter `public.orders` by `[startUtc, endUtc)` so KPIs, pagination, and exports always stay in sync.
- Source limitation noted: `public.orders` does not store a separate `captured_at` column; `created_at` is the canonical transaction timestamp used by the Payments Ledger.

## 2. Complete Export (CSV, Excel `.xlsx`, PDF)
- Added [AdminExportMenu.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/components/AdminExportMenu.tsx) gated strictly by `isSuperAdmin || hasPermission('REPORT_EXPORT')`.
- Export formats:
  - **CSV (`.csv`)**: UTF-8 BOM, formula-injection protected, all matching transactions.
  - **Excel (`.xlsx`)**: Multi-sheet workbook (`Payment Transactions`, `Refund Details`, `Export Summary`).
  - **PDF (`.pdf`)**: Multi-page landscape A4 report with KPI cards (Transactions, Captured Count, Failed/Cancel, Amount Captured, Total Refunded, Net Collected).
