# Security Audit Report — Elavin Fashion Hub / ATELIER Women

**Audit Date:** 2026-12-22  
**Updated:** 2026-12-22 (Phase 1–8 Final Reconciliation)  
**Scope:** Local workspace (`c:\Users\MovinD\Desktop\new\clothing-ecommerce`) — Next.js 16 App Router storefront & admin console, Supabase PostgreSQL migrations & RLS policies, Supabase Storage configuration, Supabase Edge Functions, authentication/RBAC guards, Razorpay payment/refund flows, and dependencies.  
**Hosted Subdomain Status:** Not provided (`[INSERT YOUR SUBDOMAIN URL]`). No live production scanning or intrusive testing was performed.

---

## 1. Reconciled Finding Counts

*(Counts corrected from initial draft to match individual finding severities 1-to-1.)*

| Severity | Finding IDs | Count |
| :--- | :--- | :---: |
| **Critical** | SEC-001, SEC-005 | **2** |
| **High** | SEC-002, SEC-003, SEC-004, SEC-006, SEC-007 | **5** |
| **Medium** | SEC-008, SEC-009, SEC-010, SEC-011, SEC-012, SEC-013, SEC-014, SEC-015, SEC-016, SEC-017, SEC-018 | **11** |
| **Low** | SEC-019, SEC-020, SEC-021, SEC-022, SEC-023, SEC-024 | **6** |
| **Informational** | SEC-025 | **1** |
| **Total** | **SEC-001 – SEC-025** | **25** |

## 2. Reconciled Status Summary

| Status | Count | Finding IDs |
| :--- | :---: | :--- |
| **FIXED AND RUNTIME VERIFIED** | **6** | SEC-004, SEC-005, SEC-006, SEC-008, SEC-017, SEC-025 |
| **FIXED LOCALLY - NOT DEPLOYED** | **19** | SEC-001, SEC-002, SEC-003, SEC-007, SEC-009, SEC-010, SEC-011, SEC-012, SEC-013, SEC-014, SEC-015, SEC-016, SEC-018, SEC-019, SEC-020, SEC-021, SEC-022, SEC-023, SEC-024 |
| **FIXED - RUNTIME VERIFICATION PENDING** | **0** | — |
| **PARTIALLY FIXED** | **0** | — |
| **OPEN** | **0** | — |
| **ACCEPTED RISK** | **0** | — |

*(Note: Full technical descriptions for every finding SEC-001–SEC-025 remain documented in the companion reports below. `SEC-001`–`SEC-024` DB/Edge Function/Cloud items require user approval for `supabase db push`, `supabase functions deploy`, and Supabase Cloud Auth dashboard updates before production protection takes effect.)*

- Remediation matrix: [SECURITY_REMEDIATION_REPORT.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/SECURITY_REMEDIATION_REPORT.md)
- Test evidence & limitations: [SECURITY_TEST_REPORT.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/SECURITY_TEST_REPORT.md)
- External/deployment checklist: [SECURITY_HARDENING_CHECKLIST.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/SECURITY_HARDENING_CHECKLIST.md)

## 3. Master Finding Index (SEC-001 to SEC-025)

| ID | Severity | Vulnerability | Status |
| :--- | :--- | :--- | :--- |
| SEC-001 | Critical | Permissive RLS `USING (true)` / `WITH CHECK (true)` on `public.stock_movements` | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-002 | High | Staff privilege escalation & SuperAdmin overwrite in `invite-staff-member` | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-003 | High | Missing `order_id`, amount, and `INR` currency validation on captured path in `sync-razorpay-payment` | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-004 | High | Missing server-side Next.js session refresh & route guard (`src/proxy.ts`) | `FIXED AND RUNTIME VERIFIED` |
| SEC-005 | Critical | `cross-spawn <7.1.1` Windows command/argument injection (3 advisories) | `FIXED AND RUNTIME VERIFIED` |
| SEC-006 | High | `zod <4.6.6` memory exhaustion advisory | `FIXED AND RUNTIME VERIFIED` |
| SEC-007 | High | Weak local Auth config (`supabase/config.toml`) & Cloud Auth/MFA gap | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-008 | Medium | Missing global HTTP security headers & route `X-Robots-Tag` | `FIXED AND RUNTIME VERIFIED` |
| SEC-009 | Medium | Unrestricted `images.remotePatterns` (`http://**`, `https://**`) | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-010 | Medium | PostgREST `.or()` filter interpolation & missing currency check in `razorpay-webhook` | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-011 | Medium | Missing `order_id` & `INR` currency check in `verify-razorpay-payment` legacy branch | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-012 | Medium | Over-privileged staff access & logo SSRF risk in `download-invoice-pdf` | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-013 | Medium | Over-broad staff write policies on `store_settings` and `profiles` | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-014 | Medium | Unprotected `SECURITY DEFINER` RPCs (`get_dashboard_product_counts`, `next_invoice_number`) | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-015 | Medium | Arbitrary-UUID RBAC helper overloads granted to `anon` | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-016 | Medium | Empty MIME bypass & missing path traversal check in `src/lib/supabase/storage.ts` | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-017 | Medium | `minimatch <11.0.8` transitive DoS/escape advisories (2 advisories) | `FIXED AND RUNTIME VERIFIED` |
| SEC-018 | Medium | `.gitignore` missing `.env`, `.env.production`, `.env.staging` | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-019 | Low | `getSafeReturnUrl()` missing control-char & URL-origin check | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-020 | Low | Legacy 2-arg `increment_coupon_usage(UUID, UUID)` granted to `authenticated` | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-021 | Low | Raw internal error messages leaked in Edge Function 500 responses | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-022 | Low | Wildcard CORS (`*`) on 6 authenticated Edge Functions | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-023 | Low | SVG uploads allowed in public `brand-assets` bucket | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-024 | Low | Public `SELECT USING (true)` on `public.store_settings` | `FIXED LOCALLY - NOT DEPLOYED` |
| SEC-025 | Informational | Stale regex in `payment-order-coordinator.test.mjs` (`finalizedOrderId` vs `paidOrderId`) | `FIXED AND RUNTIME VERIFIED` |
