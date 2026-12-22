# Security Test Report — Elavin Fashion Hub / ATELIER Women

**Date:** 2026-12-22  
**Companion Reports:** [SECURITY_AUDIT_REPORT.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/SECURITY_AUDIT_REPORT.md) | [SECURITY_REMEDIATION_REPORT.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/SECURITY_REMEDIATION_REPORT.md) | [SECURITY_HARDENING_CHECKLIST.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/SECURITY_HARDENING_CHECKLIST.md)

---

## 1. Executed Checks & Results

| Check / Test Suite | Command | Exit Code | Result | Notes |
| :--- | :--- | :---: | :--- | :--- |
| **TypeScript Type Check** | `pnpm run typecheck` | `0` | **PASSED** | 0 errors |
| **ESLint** | `pnpm run lint` | `0` | **PASSED** | 0 errors, 0 warnings |
| **Next.js Production Build** | `pnpm run build` | `0` | **PASSED** | Compiled cleanly; 105/105 static pages generated (run with network access for `next/font/google` after sandbox blocked `fonts.googleapis.com`) |
| **Security Hardening Regression Tests** | `node --test supabase/functions/_shared/security-hardening.test.mjs` | `0` | **10 / 10 PASSED** | Verifies SQL policy hardening, Edge Function fixes, `next.config.ts` headers/remotePatterns, storage checks, open-redirect helper, and `.gitignore` |
| **Existing Edge Function Unit Tests** | `node --test supabase/functions/_shared/*.test.mjs` | `1` | **25 / 26 PASSED, 1 FAILED (pre-existing)** | Pre-existing regex mismatch in `payment-order-coordinator.test.mjs:191` (`/finErr \|\| !finalizedOrderId/` vs refactored `paidOrderId` in `razorpay-webhook/index.ts`; see SEC-025) |
| **Dependency Security Audit** | `pnpm audit --json` | `1` | **6 Advisories Found** | 1 Critical (`cross-spawn`), 3 High (`cross-spawn` ×2, `zod`), 2 Moderate (`minimatch` ×2) — documented for approved upgrade |

---

## 2. Security Regression Tests Added

File: [security-hardening.test.mjs](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/_shared/security-hardening.test.mjs)

1. `stock_movements migration drops permissive USING (true) / WITH CHECK (true) policies` — **PASS**
2. `invite-staff-member blocks non-SuperAdmin custom permissions and SuperAdmin overwrites` — **PASS**
3. `sync-razorpay-payment validates order_id, amount, and INR currency for captured payments` — **PASS**
4. `verify-razorpay-payment legacy branch enforces order_id, INR currency, and amount match` — **PASS**
5. `razorpay-webhook avoids .or() string interpolation and checks INR currency on legacy fallback` — **PASS**
6. `download-invoice-pdf restricts staff access by role/permission and blocks unsafe logo URLs` — **PASS**
7. `next.config.ts sets security headers and removes wildcard HTTP/HTTPS remotePatterns` — **PASS**
8. `storage validation fails closed on empty MIME type and checks path traversal` — **PASS**
9. `ProtectedRoute delegates open-redirect validation to sanitizeInternalRedirectPath` — **PASS**
10. `.gitignore ignores .env and .env.* while keeping .env.example` — **PASS**

---

## 3. Not Executed / Limitations (Truth in Testing)

- **Live Hosted Subdomain Testing:** Not executed because no subdomain URL was provided (`[INSERT YOUR SUBDOMAIN URL]`).
- **Live Database RLS Policy Execution:** Not executed against production or staging PostgreSQL. Migration `20261222000001_security_audit_rls_hardening.sql` must be applied and verified in staging via `supabase db push` with test customer/staff JWTs.
- **Live Edge Function Invocation Tests:** Modified Edge Functions (`invite-staff-member`, `sync-razorpay-payment`, `verify-razorpay-payment`, `razorpay-webhook`, `download-invoice-pdf`, `process-razorpay-refund`) were validated statically and via regression tests; they have not been deployed or dynamically invoked against live Razorpay/Supabase.
- **Interactive Browser E2E Flow Testing:** Not executed in this session.
