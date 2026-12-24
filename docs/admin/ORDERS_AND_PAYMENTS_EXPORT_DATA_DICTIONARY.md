# Orders & Payments Export Data Dictionary — Elavin Fashion Hub

**Date:** 2026-12-24

## 1. Live Schema Verified (`oiagnrfirvhvvjzlnvbo`)
- **`public.orders`**: Core order, customer, shipping, payment summary, refund summary, and immutable `items` JSONB line-item snapshot (no separate `order_items` table exists).
- **`public.invoices`**: Linked by `order_id`; immutable `snapshot` JSONB holds HSN codes, taxable value, CGST/SGST/IGST splits, and invoice line items.
- **`public.refund_transactions`**: Linked by `order_id`; holds `razorpay_refund_id`, `amount`, `status`, `failure_reason`, `initiated_at`, `completed_at`.
- **`public.payment_attempts`**: Exists for checkout session telemetry (not required for core ledger totals).

## 2. Excluded Sensitive Fields (Never Exported)
- `orders.razorpay_signature`
- `orders.payment_capture_claim_token`
- `orders.payment_capture_claimed_at`
- Passwords, password hashes, JWT/session tokens, API keys, service-role keys, full card numbers, CVVs.
