# Guest Order Tracking Security Report — Elavin Fashion Hub / ATELIER Women

**Date:** 2026-12-22

---

## 1. Security Controls Implemented

| Control | Implementation |
| :--- | :--- |
| **Zero Account/Order Enumeration** | `request_otp` returns an identical generic message whether the order reference/contact matches or not. |
| **Original Contact Binding** | OTP can only be dispatched to the normalized `guest_contact_email` or `guest_contact_phone` persisted on the order; requester cannot override destination. |
| **Keyed HMAC-SHA256 OTP Storage** | 6-digit CSPRNG OTP is stored exclusively as an HMAC-SHA256 digest keyed with server-only `GUEST_OTP_SECRET`. Plaintext OTP is never persisted or logged. |
| **Constant-Time Verification** | `timingSafeEqual` compares computed vs stored HMAC digests. |
| **Brute-Force & Abuse Controls** | `OTP_MAX_ATTEMPTS = 5`, `OTP_RESEND_COOLDOWN_SECONDS = 60`, `OTP_MAX_PER_HOUR = 5`, `OTP_TTL_MINUTES = 10`. |
| **Single-Use Challenge** | OTP row sets `consumed_at` immediately upon successful verification. |
| **Single-Order Scoped Grants** | Grants (`TRACK`: 30 min, `CLAIM`: 15 min) are opaque 32-byte random tokens stored as SHA-256 hashes in `guest_order_tracking_grants`, revocable at any time via `action: 'revoke'`. |
| **Minimal Non-PII Tracking Payload** | Returns only order reference, date, payment status, fulfillment status, total, courier/tracking number, estimated delivery, and item summary (name/size/color/qty/image). Full billing/shipping address, email, and phone are **never** exposed. |
| **Verified Order Claiming** | `claim_order` rejects anonymous callers (`is_anonymous === true`), binds `p_target_user_id = authData.user.id` server-side, requires a valid single-use `CLAIM` grant, transfers atomically via `claim_guest_order_atomic()`, and records an immutable row in `guest_order_claim_audit`. |
| **Strict RLS Isolation** | `guest_order_tracking_otps` and `guest_order_tracking_grants` revoke all access from `PUBLIC, anon, authenticated` (`service_role` only). `guest_order_claim_audit` allows `SELECT` only for `SuperAdmin`. |

## 2. Remaining Limitations / External Requirements
- **OTP Delivery Provider:** `GUEST_OTP_DELIVERY_WEBHOOK_URL` (and optional `GUEST_OTP_DELIVERY_SECRET`) + `GUEST_OTP_SECRET` must be configured in Supabase Edge Function secrets to actually send emails/SMS in production.
- **HttpOnly Cookie Boundary:** The current tracking page holds the short-lived revocable `TRACK` token in React memory (not `localStorage`), automatically discarded on tab close or `End Tracking Session`. If cross-reload persistence is later desired, add a narrowly scoped Next.js Route Handler issuing an `HttpOnly; Secure; SameSite=Lax` cookie.
- **CAPTCHA / Turnstile:** Must be enabled in Supabase Cloud Auth for anonymous sign-in abuse protection.
