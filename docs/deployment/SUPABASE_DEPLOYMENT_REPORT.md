# Supabase Deployment Report — Elavin Fashion Hub / ATELIER Women

**Date:** 2026-12-22  
**Project Name:** `ecommerce-store`  
**Project Reference:** `oiagnrfirvhvvjzlnvbo` (`ap-northeast-1`, PostgreSQL `17.12.0.000`, `production`)  
**Storefront Origin:** `https://elavinfashionhub.elavintechsolution.in`

| Item | Status | Evidence |
| :--- | :--- | :--- |
| **4 Pending Database Migrations** | `DEPLOYED AND RUNTIME VERIFIED` | `supabase db push --yes --remote` exit `0`; `migration list --remote` shows 31/31 matched |
| **All 8 Edge Functions** | `DEPLOYED AND RUNTIME VERIFIED` | Deployed via `--use-api` (no `--prune`); all 8 `ACTIVE`; 10/10 live HTTPS probes passed |
| **`ALLOWED_ORIGIN` Secret** | `DEPLOYED AND RUNTIME VERIFIED` | Exact origin `https://elavinfashionhub.elavintechsolution.in` verified via live `OPTIONS` preflight |
| **`GUEST_OTP_SECRET` Secret** | `CONFIGURED AND TESTED` | 32-byte CSPRNG secret set remotely (never printed); live `request_otp` / `verify_otp` probes succeeded |
| **Email OTP Delivery Webhook** | `EXTERNAL ACCESS REQUIRED` | `GUEST_OTP_DELIVERY_WEBHOOK_URL` / `GUEST_OTP_DELIVERY_SECRET` not configured yet (Supabase Auth SMTP is not directly callable from custom Edge Functions) |
| **Auth Anonymous Sign-Ins / Turnstile / MFA** | `EXTERNAL ACCESS REQUIRED` | Configure in Supabase Cloud Dashboard (`config.toml` does not auto-sync hosted Auth toggles) |
| **Netlify Build/Deploy** | `EXTERNAL ACCESS REQUIRED` | Netlify CLI is not installed locally; `https://elavinfashionhub.elavintechsolution.in` returns `200 OK` over HTTPS with security headers |
