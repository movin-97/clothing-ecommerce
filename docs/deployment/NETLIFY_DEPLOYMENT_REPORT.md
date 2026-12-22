# Netlify Deployment Report — Elavin Fashion Hub / ATELIER Women

**Date:** 2026-12-22  
**Live Domain:** `https://elavinfashionhub.elavintechsolution.in`  
**Hosting Provider:** Netlify (confirmed via `server: Netlify` response header)

## Verified Live Status
| Check | Status | Evidence |
| :--- | :--- | :--- |
| **HTTPS & Availability** | `COMPLETED AND VERIFIED` | `HEAD https://elavinfashionhub.elavintechsolution.in` → `200 OK` |
| **Live Security Headers** | `COMPLETED AND VERIFIED` | `strict-transport-security: max-age=63072000; includeSubDomains; preload`, `x-content-type-options: nosniff`, `x-frame-options: DENY`, `referrer-policy: strict-origin-when-cross-origin` |
| **CLI Deployment / Env Var Audit** | `EXTERNAL ACCESS REQUIRED` | `netlify` CLI is not installed in this environment. Verify in Netlify Dashboard that `NEXT_PUBLIC_SUPABASE_URL` points to `https://oiagnrfirvhvvjzlnvbo.supabase.co`, `NEXT_PUBLIC_SITE_URL=https://elavinfashionhub.elavintechsolution.in`, and trigger a redeploy with the latest local code (collapsible filters, `E` favicon, Guest Checkout, `src/proxy.ts`). |

## Required Netlify Environment Variables (Names Only)
- `NEXT_PUBLIC_SUPABASE_URL` → `https://oiagnrfirvhvvjzlnvbo.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` → Supabase public anon key (safe for browser)
- `NEXT_PUBLIC_SITE_URL` → `https://elavinfashionhub.elavintechsolution.in`
- `NEXT_PUBLIC_RAZORPAY_KEY_ID` → Razorpay public Key ID (`rzp_test_...` during testing)
- **Never expose** `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, or `GUEST_OTP_SECRET` in `NEXT_PUBLIC_*`.
