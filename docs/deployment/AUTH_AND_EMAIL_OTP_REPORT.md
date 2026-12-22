# Auth & Email OTP Report — Elavin Fashion Hub / ATELIER Women

**Date:** 2026-12-22  
**Project Reference:** `oiagnrfirvhvvjzlnvbo` (`ecommerce-store`)  
**Storefront Domain:** `https://elavinfashionhub.elavintechsolution.in`

| Item | Status | Notes |
| :--- | :--- | :--- |
| **`ALLOWED_ORIGIN` Secret** | `COMPLETED AND VERIFIED` | Set to `https://elavinfashionhub.elavintechsolution.in` (no wildcards, no auto-`www`) |
| **`GUEST_OTP_SECRET` Secret** | `CONFIGURED AND TESTED` | Set remotely as 32-byte CSPRNG hex (never exposed) |
| **Email-Only OTP Security Design** | `COMPLETED AND VERIFIED` | Keyed HMAC-SHA256 hash, `timingSafeEqual`, single-use `consumed_at`, max 5 attempts, 60s cooldown, 5/hr limit, zero-enumeration generic response, no SMS required |
| **Custom Edge Function Email Delivery** | `EXTERNAL ACCESS REQUIRED` | Supabase Auth SMTP serves Auth messages only and cannot be directly invoked from Deno Edge Functions without a delivery relay (`GUEST_OTP_DELIVERY_WEBHOOK_URL` + optional `GUEST_OTP_DELIVERY_SECRET`) |
| **Anonymous Sign-Ins** | `EXTERNAL ACCESS REQUIRED` | Enable in Supabase Dashboard → Authentication → Providers → Anonymous Sign-Ins |
| **CAPTCHA / Cloudflare Turnstile** | `EXTERNAL ACCESS REQUIRED` | Configure in Supabase Dashboard → Authentication → Bot and Abuse Protection |
| **Site URL & Redirect Allowlist** | `EXTERNAL ACCESS REQUIRED` | Set Site URL `https://elavinfashionhub.elavintechsolution.in` and exact routes: `/auth/callback`, `/auth/verify`, `/auth/verify/confirm`, `/reset-password`, `/account`, `/account/profile` |
| **Staff TOTP MFA** | `EXTERNAL ACCESS REQUIRED` | Enable in Supabase Dashboard → Authentication → Multi-Factor Auth |
