# Guest Order Claim Security Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Supabase Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`)  
**Date:** 2026-12-22

---

## 1. Security Controls Enforced

| Control | Implementation | Verification Status |
| :--- | :--- | :--- |
| **No email enumeration** | `request_otp` returns identical `200` generic message for unknown order or mismatched contact | Live probe verified (`200`) |
| **Anonymous claim blocked** | `claim_order` rejects missing JWT (`401`) and `is_anonymous === true` (`403`) | Live probe (`401`) + unit test |
| **Confirmed email required** | `claim_order` requires `authData.user.email && authData.user.email_confirmed_at` | Unit test verified |
| **Email match enforced** | Normalized verified account email must equal normalized stored `guest_contact_email` (`403` on mismatch) | Unit test verified |
| **No client-supplied owner ID** | `p_target_user_id` comes strictly from verified `authData.user.id` | Unit test verified |
| **Single-use, order-scoped grant** | `guest_order_tracking_grants` locked `FOR UPDATE`, `purpose = 'CLAIM'`, revoked atomically on claim | Migration review |
| **Replay / duplicate claim prevention** | `orders` locked `FOR UPDATE`; `claimed_from_guest_at IS NOT NULL` rejected (`409` in Edge Function + atomic RPC guard) | Migration review + code review |
| **Audit trail preserved** | `guest_order_claim_audit` records `order_id`, `previous_customer_id`, `new_customer_id`, `grant_id` | Migration review |
| **No duplicate user on collision** | `PostPurchaseAccountCard` detects `email_exists` and redirects to Sign In & Claim (never calls `signUp()`) | Unit test verified |
| **Dependency hygiene** | `pnpm audit --json` reports **0 vulnerabilities** | Live audit verified |

## 2. Remaining External Prerequisites

1. **Email OTP Delivery Provider:** `GUEST_OTP_DELIVERY_WEBHOOK_URL` is not yet configured in Supabase Edge Function secrets for `oiagnrfirvhvvjzlnvbo`. Until connected, OTPs are generated and stored hashed safely, but no email is dispatched to customers.
2. **Netlify Frontend Redeploy:** Live `https://elavinfashionhub.elavintechsolution.in` still needs to be redeployed from the latest repository build to serve the updated `PostPurchaseAccountCard` and `ClaimGuestOrderCard`.

## 3. Verification Boundaries

- No real customer orders were modified or claimed during testing.
- Full end-to-end OTP email receipt → verify → claim requires configuring `GUEST_OTP_DELIVERY_WEBHOOK_URL` and deploying the updated Netlify frontend.
