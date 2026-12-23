# Global Price Adjustment & Custom Delivery Partner — Deployment Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Supabase Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`)  
**Storefront Domain:** `https://elavinfashionhub.elavintechsolution.in`  
**Date:** 2026-12-22

---

## 1. Deployment Status

| Component | Status | Evidence |
| :--- | :--- | :--- |
| **Database migrations** | None required | Reuses existing `store_settings` `'general'` key and `orders.courier_name` (`TEXT`). |
| **Supabase Edge Function (`create-razorpay-order`)** | **DEPLOYED & ACTIVE** | Deployed via `--use-api --yes --remote` to `oiagnrfirvhvvjzlnvbo` (no `--prune`). |
| **Frontend (Netlify)** | **PENDING (external)** | `netlify` CLI is not installed locally; deploy latest repository build via Netlify Dashboard / connected Git pipeline. |
| **Live Browser E2E Verification** | **PENDING (Netlify redeploy)** | Required on live `https://elavinfashionhub.elavintechsolution.in` once Netlify deploys the updated build. |

## 2. Verification Results

- **Unit & regression suite:** `56/56` **PASS** ([global-pricing-and-courier.test.mjs](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/_shared/global-pricing-and-courier.test.mjs))
- **TypeScript (`pnpm run typecheck`):** **PASS** (0 errors)
- **ESLint (`pnpm run lint`):** **PASS** (0 errors, 0 warnings)
- **Production build (`pnpm run build`):** **PASS** (exit 0, `108/108` static pages + `ƒ Proxy (Middleware)`)
- **Dependency audit (`pnpm audit --json`):** **PASS** (`0` vulnerabilities)

## 3. Related Reports
- [GLOBAL_PRICE_ADJUSTMENT_IMPLEMENTATION_REPORT.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/admin/GLOBAL_PRICE_ADJUSTMENT_IMPLEMENTATION_REPORT.md)
- [ADMIN_CUSTOM_DELIVERY_PARTNER_REPORT.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/admin/ADMIN_CUSTOM_DELIVERY_PARTNER_REPORT.md)
