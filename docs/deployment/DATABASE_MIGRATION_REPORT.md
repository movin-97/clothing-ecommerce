# Database Migration Report — Elavin Fashion Hub / ATELIER Women

**Date:** 2026-12-22  
**Project Reference:** `oiagnrfirvhvvjzlnvbo` (`ecommerce-store`, PostgreSQL `17.12.0.000`)

## Applied Migrations (All 31/31 Local ↔ Remote Matched)
| Migration | Status | Notes |
| :--- | :--- | :--- |
| `20261201000004_coupon_usage_reservations.sql` | `DEPLOYED AND RUNTIME VERIFIED` | Applied cleanly |
| `20261202000001_storefront_pagination_return_window.sql` | `DEPLOYED AND RUNTIME VERIFIED` | Applied cleanly |
| `20261222000001_security_audit_rls_hardening.sql` | `FAILED - FIXED AND RETESTED` | Initial push stopped on `REVOKE ... increment_coupon_usage(uuid, uuid)` (`42883` not found remotely); wrapped in `to_regprocedure(...) IS NOT NULL` guard and re-applied cleanly (exit `0`) |
| `20261222000002_guest_checkout_and_tracking.sql` | `DEPLOYED AND RUNTIME VERIFIED` | Additive guest columns, RLS-isolated OTP/grant/audit tables, `claim_guest_order_atomic()`, and `trg_orders_sync_guest_metadata` applied cleanly |

## Data Preservation
- Zero `DROP TABLE`, `TRUNCATE`, or `db reset` executed.
- All existing customer, order, payment, and product records preserved.

## Rollback Notes
- Full commented rollback statements are included at the bottom of `20261222000002_guest_checkout_and_tracking.sql`.
