# GST & Financial Export Reconciliation Report — Elavin Fashion Hub

**Date:** 2026-12-24

## 1. Snapshot Integrity
- When an order has an issued `public.invoices` record, line-item HSN codes, discounts, taxable values, and CGST/SGST/IGST amounts are sourced directly from the immutable `invoices.snapshot` JSONB.
- Otherwise, line items are sourced from the immutable `orders.items` JSONB snapshot (never from current live product catalog prices).

## 2. Double-Counting Prevention
- **Orders CSV:** Uses normalized `ORDER_ITEM` rows (repeating parent order ID/number for traceability); order-level KPI totals in **Excel Export Summary** and **PDF Summary Cards** sum strictly over distinct `orders` rows.
- **Payments Export:** Distinguishes **Gross Amount**, **Captured Amount** (only `payment_status = 'PAID'`), **Refunded Amount** (only `refund_transactions.status = 'SUCCESSFUL'`), **Processing Refund Amount**, **Net Collected Amount** (`max(0, captured - refunded)`), and **Outstanding Amount**.

## 3. Source-Data Limitations
- No separate `captured_at` column exists on `public.orders`; `created_at` is used as the Payment Date basis.
- Cess, processing fee, and settlement payout timestamps are not stored in `public.orders` and are not fabricated.
- Exports preserve stored evidence for accountant/auditor review; they do not guarantee statutory GST filing compliance.
