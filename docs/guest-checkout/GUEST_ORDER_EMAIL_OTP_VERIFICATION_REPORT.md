# Guest Order Email OTP Verification Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Supabase Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`)  
**Date:** 2026-12-22

---

## 1. Root Cause of Email OTP Non-Delivery

Remote secret inspection (`supabase secrets list --remote` — names only, zero values printed) confirmed that **neither `RESEND_API_KEY` (nor `GUEST_OTP_FROM_EMAIL`) nor `GUEST_OTP_DELIVERY_WEBHOOK_URL` is configured** in Supabase Edge Function secrets on `oiagnrfirvhvvjzlnvbo`:

- Configured remote secrets: `ALLOWED_ORIGIN`, `GUEST_OTP_SECRET`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, and standard `SUPABASE_*` system secrets.
- Supabase Auth (GoTrue) SMTP is configured for `smtp.resend.com` (`sender_name: "Elavin Fashion Hub"`), **but custom Supabase Edge Functions cannot access GoTrue's internal SMTP credentials**.
- Consequently, `guest-order-tracking` generated and stored the keyed-HMAC OTP hash in `public.guest_order_tracking_otps`, returned a generic `200` (zero-enumeration), and hit its unconfigured-provider warning branch without dispatching an email.

## 2. Code Fix Implemented & Deployed

Updated [guest-order-tracking/index.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/guest-order-tracking/index.ts) and redeployed to `oiagnrfirvhvvjzlnvbo` (`--use-api --yes --remote`, **ACTIVE**):

- Added direct **Resend API** delivery (`https://api.resend.com/emails`) when `RESEND_API_KEY` and `GUEST_OTP_FROM_EMAIL` are set (matching the project's existing Resend provider without requiring a separate webhook server).
- Preserved `GUEST_OTP_DELIVERY_WEBHOOK_URL` (+ optional `GUEST_OTP_DELIVERY_SECRET`) as an alternative delivery path.
- Logs only safe status codes on delivery failure — **never logs plaintext OTP, recipient email address, or secret values**.
- Preserved all existing security controls: keyed-HMAC OTP hash, 10-minute TTL, single-use consumption, 5 attempts max, 60-second resend cooldown, 5/hour cap, generic zero-enumeration `200` response, confirmed-email match check (`403`), anonymous claim block (`403`), and atomic `claim_guest_order_atomic()` RPC.

## 3. Verification Status (Truth-in-Testing)

| Criterion | Status | Evidence |
| :--- | :--- | :--- |
| **Root cause identified** | **COMPLETE** | Verified via `supabase secrets list --remote`. |
| **Edge Function updated & deployed** | **DEPLOYED & ACTIVE** | `guest-order-tracking` deployed to `oiagnrfirvhvvjzlnvbo`. |
| **Unit / security regression checks** | **PASS (51/51)** | Includes Resend API integration & no-OTP-logging checks. |
| **Real OTP delivered to test inbox** | **BLOCKED (External Secret Missing)** | Requires `RESEND_API_KEY` + `GUEST_OTP_FROM_EMAIL` (or `GUEST_OTP_DELIVERY_WEBHOOK_URL`). No fake delivery claimed. |
| **Browser E2E OTP → verify → claim → My Orders** | **BLOCKED (External Secret + Netlify Redeploy)** | Pending secret setup above and Netlify frontend redeploy. |

## 4. Exact Action Required to Unblock Live Email OTP

Set the Resend credentials in Supabase Edge Function secrets for `oiagnrfirvhvvjzlnvbo` (replace placeholders with your verified Resend API key and verified sender address):

```powershell
pnpm exec supabase secrets set RESEND_API_KEY="re_YOUR_REAL_KEY" GUEST_OTP_FROM_EMAIL="Elavin Fashion Hub <noreply@YOUR_VERIFIED_DOMAIN>" --remote
```
*(No redeployment of `guest-order-tracking` is required after setting the secrets.)*
