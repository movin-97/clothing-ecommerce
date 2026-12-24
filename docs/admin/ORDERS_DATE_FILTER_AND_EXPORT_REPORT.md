# Orders Date Filter & Complete Export Report — Elavin Fashion Hub

**Date:** 2026-12-24
**Scope:** `/admin/orders`

## 1. Shared Date Filtering (`Asia/Kolkata`)
Replaced the inline `<select>` on `/admin/orders` with the shared [AdminDateRangeFilter.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/components/admin/AdminDateRangeFilter.tsx) powered by [order-date-range.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/utils/order-date-range.ts):
- Presets: **All Dates**, **Today**, **Yesterday**, **This Week** (Monday start), **This Month**, **This Year**, **Custom Date Range**.
- Date basis clearly labelled: **Order Date (IST)** (`public.orders.created_at`).
- Half-open UTC intervals `[startUtc, endUtc)` include the complete custom end date.
- Existing filters preserved: Customer Type (`GUEST`, `REGISTERED`, `CLAIMED`), Order Status, Payment Status, Search, and clickable summary cards.

## 2. Complete Export (CSV, Excel `.xlsx`, PDF)
- Added [AdminExportMenu.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/components/AdminExportMenu.tsx) gated strictly by `isSuperAdmin || hasPermission('REPORT_EXPORT')`.
- Shows pre-download confirmation modal with exact matching record count, date range, date basis, and active filters.
- Fetches **all** matching records in 500-row chunks via [admin-export-service.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/services/admin-export-service.ts) (never truncated to pagination or Supabase's 1000-row default).
- Export formats implemented via [export-serializers.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/utils/export-serializers.ts):
  - **CSV (`.csv`)**: UTF-8 with BOM (Tamil/English safe), formula-injection sanitized, normalized line-item rows with repeated order/invoice/tax metadata.
  - **Excel (`.xlsx`)**: Genuine multi-sheet workbook (`exceljs`) with **Orders**, **Order Items**, **Tax Breakdown**, **Shipping & Dispatch**, **Refunds**, and **Export Summary** sheets (bold headers, frozen header row, auto-filter, numeric INR cells).
  - **PDF (`.pdf`)**: Landscape A4 multi-page report (`pdf-lib`) with header metadata, KPI cards, repeated table headers, and page numbers.
