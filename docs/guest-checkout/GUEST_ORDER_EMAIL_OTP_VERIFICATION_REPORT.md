# Guest Order Email OTP Verification Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Supabase Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`)  
**Date:** 2026-12-22

---

## 1. Exact Root Cause Found & Fixed

Even after `RESEND_API_KEY` and `GUEST_OTP_FROM_EMAIL` were configured on `oiagnrfirvhvvjzlnvbo`, **no OTP request ever reached the Resend API** because of a **silent PostgreSQL column-name mismatch** in [guest-order-tracking/index.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/guest-order-tracking/index.ts):

1. Both `resolveOrderByReference()` and `get_status` queried two **non-existent columns** on `public.orders`:
   - `awb_number` (does not exist — only `tracking_number` exists)
   - `estimated_delivery_date` (does not exist — real column is **`estimated_delivery_at`**)
2. `resolveOrderByReference()` destructured only `{ data }` and **silently ignored `error`**, so PostgREST's `42703` error caused it to return `null` on **every single order lookup**.
3. As a result, `request_otp` exited early with the generic `200 OK` zero-enumeration message before generating an OTP, inserting into `guest_order_tracking_otps`, or calling `https://api.resend.com/emails`.
4. Additionally, non-UUID `order_number` lookups were case-sensitive (now normalized with `.toUpperCase()`), and `guest_order_tracking_otps` insert errors were silently ignored.

## 2. Secrets & Function Status (No Values Printed)

| Check | Status |
| :--- | :--- |
| `RESEND_API_KEY` | **Present** (`oiagnrfirvhvvjzlnvbo`) |
| `GUEST_OTP_FROM_EMAIL` | **Present** (`oiagnrfirvhvvjzlnvbo`) |
| `GUEST_OTP_SECRET` | **Present** (`oiagnrfirvhvvjzlnvbo`) |
| `ALLOWED_ORIGIN` | **Present** (`oiagnrfirvhvvjzlnvbo`) |
| `guest-order-tracking` CORS `OPTIONS` | **200 OK** (`Access-Control-Allow-Origin: https://elavinfashionhub.elavintechsolution.in`) |
| `guest-order-tracking` redeploy | **DEPLOYED & ACTIVE** (`--use-api --yes --remote`) |

## 3. Fixes Applied in `guest-order-tracking/index.ts`

- Replaced `awb_number, estimated_delivery_date` with `estimated_delivery_at` in `OrderRecord`, `buildMinimalTrackingSummary()`, `resolveOrderByReference()`, and `get_status`.
- Normalized non-UUID `order_number` lookups with `.toUpperCase()` (so `ord-...` matches `ORD-...`).
- Checked and logged `error.code` for `resolveOrderByReference`, `guest_order_tracking_otps` rate-limit read, and `guest_order_tracking_otps` insert.
- Added safe structured JSON diagnostic logs (zero OTP, zero full email, zero API key, zero auth headers):
  - `guest_otp_request_received`
  - `guest_otp_order_lookup_completed` (`found`, `errorCode`)
  - `guest_otp_recipient_resolved` (`matched`, `channel`)
  - `guest_otp_rate_limited` (`reason`)
  - `guest_otp_insert_failed` (`code`)
  - `guest_otp_resend_attempt_started`
  - `guest_otp_resend_response` (`status`, `providerEmailId`)
  - `guest_otp_resend_failed` (`status`, `errorName`)
- Preserved all existing security controls (HMAC-SHA256 OTP hash, 10-min TTL, single-use, 5 attempts, 60s cooldown, 5/hr cap, zero-enumeration `200`, confirmed-email match `403`, atomic `claim_guest_order_atomic()`).

## 4. Test Results

- `node --test supabase/functions/_shared/*.test.mjs`: **51/51 PASS** (includes new regression assertions banning `awb_number` / `estimated_delivery_date`, verifying `estimated_delivery_at`, `.toUpperCase()`, `guest_otp_resend_response`, and no plaintext OTP logging).
- Live probe after redeploy: `REQUEST_OTP:200` with generic zero-enumeration message.

## 5. Next Step for Live Delivery Verification

Trigger **Request OTP** again using a real controlled guest order reference (`ORD-XXXXXXXX`) and its matching checkout email:
- Check **Resend Email Logs** for the new OTP email entry.
- Check **Supabase Dashboard → Edge Functions → `guest-order-tracking` → Logs** for the new `guest_otp_order_lookup_completed`, `guest_otp_recipient_resolved`, and `guest_otp_resend_response` (or `guest_otp_resend_failed`) events.
- Confirm inbox receipt, enter the OTP, verify, and claim into the matching confirmed account.
