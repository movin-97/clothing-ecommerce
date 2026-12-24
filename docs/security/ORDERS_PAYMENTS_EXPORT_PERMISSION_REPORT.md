# Orders & Payments Export Permission Report — Elavin Fashion Hub

**Date:** 2026-12-24

## 1. Strict Export Authorization
- Reuses canonical existing permission **`REPORT_EXPORT`** (already in `src/types/index.ts`, `KNOWN_PERMISSIONS`, `ALL_ROLES_CATALOG`, and `invite-staff-member`).
- `ORDER_VIEW` and `PAYMENT_VIEW` alone do **not** display or grant export actions.
- Only `SuperAdmin` or active staff explicitly holding `REPORT_EXPORT` see the **Export** menu on `/admin/orders` and `/admin/payments`.
- No new permission keys were introduced; existing staff permissions were not broadened.

## 2. Audit Logging
- Every export attempt writes to `public.audit_logs` via `recordExportAuditLog()` (`ORDERS_DATA_EXPORT` / `PAYMENTS_DATA_EXPORT`) recording: format, date range label, filter categories, matching record count, timestamp, and `COMPLETED`/`FAILED` status.
- Zero customer PII, payment payloads, or secret values are written to `audit_logs`.

## 3. Download Delivery & Formula Injection Defense
- Files are generated in-memory and downloaded directly via short-lived object URLs (revoked after `1000ms`) — zero permanent public download links.
- Text cells starting with `=`, `+`, `-`, `@`, `\t`, `\r` are prefixed with `'` to block spreadsheet formula injection without corrupting legitimate numeric financial cells.
