# Security Remediation Report — Elavin Fashion Hub / ATELIER Women

**Date:** 2026-12-22  
**Companion Audit:** [SECURITY_AUDIT_REPORT.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/SECURITY_AUDIT_REPORT.md)

This document records every implemented fix, affected file, remediation status, and required deployment action.

---

## 1. Summary by Remediation Status

| Status | Count | Finding IDs |
| :--- | :---: | :--- |
| **Fixed & Verified (Local Code / Static Regression Tests)** | 9 | SEC-002, SEC-003, SEC-008, SEC-009, SEC-010, SEC-011, SEC-012, SEC-016, SEC-018, SEC-019, SEC-021 *(11 findings)* |
| **Fixed in Repo — Requires DB Push / Deploy Approval** | 5 | SEC-001, SEC-007, SEC-013, SEC-014, SEC-015, SEC-020 *(6 findings)* |
| **Open — Requires Architecture / Major Upgrade Approval** | 5 | SEC-004 (`src/proxy.ts` server-side auth middleware), SEC-005 (`cross-spawn` override), SEC-006 (`zod` v3→v4 migration), SEC-017 (`minimatch` override), SEC-022 (Edge Function CORS origin restriction) |
| **Accepted / Low-Risk Hardening Backlog** | 3 | SEC-023 (SVG upload policy in `brand-assets`), SEC-024 (`store_settings` public key whitelist), SEC-025 (pre-existing regex drift in `payment-order-coordinator.test.mjs`) |

---

## 2. Implemented Fixes

### Supabase Database Migration (Requires `supabase db push` Approval)
**File:** [20261222000001_security_audit_rls_hardening.sql](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/migrations/20261222000001_security_audit_rls_hardening.sql)
- **SEC-001 (Critical):** Drops permissive `staff_read_stock_movements` (`USING (true)`) and `staff_insert_stock_movements` (`WITH CHECK (true)`) policies on `public.stock_movements`; replaces with `is_staff(auth.uid())` for `SELECT` and `INVENTORY_ADJUST` / `PROCUREMENT_RECEIVE` / `SuperAdmin` for `INSERT`.
- **SEC-013 (Medium):** Tightens `store_settings` write policies to `STORE_SETTINGS_EDIT` / `SuperAdmin` (delete `SuperAdmin` only) and `profiles` staff `UPDATE` policy to `CUSTOMER_EDIT` / `SuperAdmin`.
- **SEC-014 (Medium):** Adds explicit `is_staff(auth.uid())` check to `get_dashboard_product_counts()` and `OrderManager` / `FinanceManager` / `SuperAdmin` check to `next_invoice_number()`.
- **SEC-015 (Medium):** Revokes `EXECUTE` on arbitrary-UUID RBAC helper overloads (`is_staff(UUID)`, `has_role(TEXT, UUID)`, `has_role(UUID, TEXT)`, `is_super_admin(UUID)`, `has_permission(TEXT, UUID)`, `has_permission(UUID, TEXT)`) from `PUBLIC, anon`.
- **SEC-020 (Low):** Revokes `EXECUTE` on legacy 2-arg `increment_coupon_usage(UUID, UUID)` from `PUBLIC, anon, authenticated`.

### Supabase Edge Functions (Requires `supabase functions deploy` Approval)
1. **[invite-staff-member/index.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/invite-staff-member/index.ts)** — *SEC-002 (High), SEC-021 (Low)*
   - Restricted custom `permissions` assignment strictly to `SuperAdmin` (validated against `DEFAULT_ROLE_PERMISSIONS.SuperAdmin`). Non-`SuperAdmin` callers can assign only `DEFAULT_ROLE_PERMISSIONS[role]`.
   - Blocked non-`SuperAdmin` callers from modifying existing `SuperAdmin` accounts.
   - Enforced 12-character minimum password length when `password` is supplied on staff creation.
   - Paginated `auth.admin.listUsers({ page, perPage: 100 })` (up to 20 pages) to avoid missing existing users.
   - Masked raw internal exception messages in 500 responses.
2. **[sync-razorpay-payment/index.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/sync-razorpay-payment/index.ts)** — *SEC-003 (High), SEC-021 (Low)*
   - Enforced `order_id === order.razorpay_order_id`, `isExactPaiseMatch(orderAmountPaise, payment.amount)`, and `currency === 'INR'` on **both** `capturedPayment` reconciliation branches before marking orders `PAID`/`CONFIRMED`.
   - Masked raw internal exception messages in 500 responses.
3. **[verify-razorpay-payment/index.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/verify-razorpay-payment/index.ts)** — *SEC-011 (Medium), SEC-021 (Low)*
   - Added `order_id === order.razorpay_order_id` and `currency === 'INR'` validation in Branch B (legacy order reconciliation).
   - Masked raw internal exception messages in 500 responses.
4. **[razorpay-webhook/index.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/razorpay-webhook/index.ts)** — *SEC-010 (Medium)*
   - Validated `eventId` against `/^[a-zA-Z0-9_.-]{1,128}$/`.
   - Replaced PostgREST `.or()` string interpolation with separate parameterized `.eq()` queries.
   - Added `currency === 'INR'` validation on legacy orders fallback.
5. **[download-invoice-pdf/index.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/download-invoice-pdf/index.ts)** — *SEC-012 (Medium)*
   - Restricted staff invoice downloads to `SuperAdmin`, `OrderManager`, `FinanceManager`, `CustomerSupport`, or holders of `ORDER_VIEW` / `PAYMENT_VIEW` / `FINANCE_REPORT_VIEW`.
   - Hardened `snapshot.seller.logoUrl` fetch to require `https:` and reject localhost / private IPv4 / link-local / `[::1]` hosts.
6. **[process-razorpay-refund/index.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/process-razorpay-refund/index.ts)** — *SEC-021 (Low)*
   - Masked raw internal exception messages in 500 responses.

### Next.js Application, Storage & Repository Config
1. **[next.config.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/next.config.ts)** — *SEC-008 (Medium), SEC-009 (Medium)*
   - Added global baseline security headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, `Strict-Transport-Security: max-age=63072000; includeSubDomains; preload`.
   - Extended auth `no-store` / `noindex` headers to `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, `/admin/login`.
   - Added `X-Robots-Tag: noindex, nofollow` and private cache-control headers on `/admin/:path*`, `/account/:path*`, `/checkout/:path*`.
   - Replaced wildcard `http://**` and `https://**` `images.remotePatterns` with explicit HTTPS allowlist: `**.supabase.co`, `images.unsplash.com`, `elavinfashionhub.com`, `**.elavinfashionhub.com`.
2. **[src/lib/supabase/storage.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/lib/supabase/storage.ts)** — *SEC-016 (Medium)*
   - Changed `validateStorageUpload()` to fail closed when `file.type` is empty/missing.
   - Added `assertSafeStoragePath()` to reject empty paths, leading slashes, backslashes, null bytes, and `.` / `..` segments in `uploadStorageFile()` and `createStorageSignedUrl()`.
3. **[src/features/authentication/components/ProtectedRoute.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/authentication/components/ProtectedRoute.tsx)** — *SEC-019 (Low)*
   - Replaced simplified `getSafeReturnUrl()` check with `sanitizeInternalRedirectPath()` from `@/lib/config/site-url`.
4. **[.gitignore](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/.gitignore)** — *SEC-018 (Medium)*
   - Added `.env`, `.env.*`, and `!.env.example`.
5. **[supabase/config.toml](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/config.toml)** — *SEC-007 (High — local config)*
   - Updated `minimum_password_length = 10`, `password_requirements = "lower_upper_letters_digits"`, and `secure_password_change = true`.
