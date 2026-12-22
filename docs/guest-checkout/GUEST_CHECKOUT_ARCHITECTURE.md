# Guest Checkout Architecture — Elavin Fashion Hub / ATELIER Women

**Date:** 2026-12-22  
**Pattern:** Guest-First Checkout + Existing Customer Login + Optional Post-Purchase Account Creation + Secure Cross-Device Guest Order Tracking

---

## 1. Current Checkout Flow (Baseline)
1. Customer adds items to cart (`CartContext`, `localStorage` guest key before login).
2. Navigating to `/checkout` redirects unauthenticated users directly to `/login?returnUrl=/checkout`.
3. Authenticated customer selects a saved address from `public.user_addresses`.
4. `CheckoutClientView` invokes Supabase Edge Function `create-razorpay-order` with `checkoutSessionId`, `items`, `deliveryAddress`, and optional `couponCode`.
5. `create-razorpay-order` ignores client prices, validates stock/coupons/GST/shipping server-side in integer paise, claims a `checkout_sessions` row, and creates a Razorpay order.
6. Customer pays via Razorpay Checkout modal; `verify-razorpay-payment` verifies HMAC-SHA256 signature and gateway capture, then calls `finalize_checkout_order()` (`service_role` only).
7. `razorpay-webhook` provides idempotent server-to-server reconciliation via `payment_events`.

## 2. Proposed Guest Checkout Flow
1. Unauthenticated shopper visits `/checkout` and sees **two prominent options**:
   - **Continue as Guest** (creates an ephemeral Supabase anonymous session via `supabase.auth.signInAnonymously()` lazily, preserving the existing bag).
   - **Sign In to Existing Account** (redirects to `/login?returnUrl=/checkout` with existing cart merge).
2. Already-authenticated registered customers proceed **directly** to the unchanged saved-address checkout flow.
3. Anonymous guest enters **Contact Information** (full name, email, 10-digit Indian mobile) and **Delivery Information** (address line 1/2, landmark, city, state, 6-digit PIN code).
4. Checkout calls the **existing** `create-razorpay-order` and `verify-razorpay-payment` Edge Functions using the anonymous user's Supabase JWT (`is_anonymous = true`).
5. Server persists `is_guest_order = true`, normalized `guest_contact_email`, and normalized `guest_contact_phone` on the checkout snapshot and finalized `public.orders` row.
6. After `PAID` confirmation, `/order-confirmation/[orderId]` displays an optional **"Create My Account"** card (uses `supabase.auth.updateUser({ email, password })` to upgrade the anonymous UUID in place — never calls `signUp()`).

## 3. Existing-User & Order Claim Flow
- Registered customers with an existing account can sign in normally at any time; `CartContext` deterministically merges guest cart items into their account cart.
- To claim a previous guest order into an existing registered account, the customer verifies ownership of the original checkout contact via a **single-use OTP challenge** scoped to that exact order; `claim_guest_order_atomic()` atomically transfers `customer_id`, sets `claimed_from_guest_at` / `claimed_by_user_id`, revokes the claim grant, and records an immutable row in `guest_order_claim_audit`.
- Never transfers orders based solely on email string matching.

## 4. Database Impact (`20261222000002_guest_checkout_and_tracking.sql`)
- Extends `public.orders` (additive nullable/defaulted columns only; zero changes to historical rows):
  - `is_guest_order BOOLEAN NOT NULL DEFAULT FALSE`
  - `guest_contact_email TEXT`
  - `guest_contact_phone TEXT`
  - `claimed_from_guest_at TIMESTAMPTZ`
  - `claimed_by_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL`
- Adds 3 strictly RLS-protected internal tables (`service_role` only; `guest_order_claim_audit` readable by `SuperAdmin`):
  - `public.guest_order_tracking_otps`
  - `public.guest_order_tracking_grants`
  - `public.guest_order_claim_audit`
- Adds `public.claim_guest_order_atomic()` (`SECURITY DEFINER`, `service_role` only, `SET search_path = pg_catalog, public, pg_temp`).
- Extends `public.finalize_checkout_order()` to persist `is_guest_order`, `guest_contact_email`, and `guest_contact_phone` from `checkout_sessions`.

## 5. Authentication & RLS Impact
- Supabase Anonymous Auth issues a valid JWT with PostgreSQL role `authenticated` and JWT claim `is_anonymous: true`.
- Existing owner-scoped RLS policies (`customer_id = auth.uid()`, `user_id = auth.uid()`) automatically isolate each anonymous guest session to its own cart/orders.
- Sensitive tables (`orders`, `guest_order_tracking_otps`, `guest_order_tracking_grants`, `guest_order_claim_audit`, `staff_roles`, `stock_movements`) are **never** opened publicly or broadly to anonymous users.
- Cross-device guest tracking does **not** rely on anonymous sessions; it uses single-order OTP verification + opaque short-lived hashed tracking tokens.

## 6. Security Trust Boundaries
- Browser (untrusted) → Next.js App Router → Supabase Auth (`signInAnonymously`, `updateUser`, normal login)
- Browser (untrusted) → Existing Razorpay Edge Functions (server-side pricing, stock, HMAC verification)
- Browser (untrusted) → `guest-order-tracking` Edge Function (keyed-HMAC OTP, single-use grants, zero enumeration, minimal non-PII response)
- Edge Functions (`service_role`) → PostgreSQL (`claim_guest_order_atomic`, `finalize_checkout_order`)

## 7. Migration & Rollback Strategy
- **Forward:** Review and apply `supabase/migrations/20261222000002_guest_checkout_and_tracking.sql` via `supabase db push`, enable Anonymous Sign-Ins + CAPTCHA/Turnstile in Supabase Cloud, set `GUEST_OTP_SECRET`, and deploy Edge Functions.
- **Rollback:** All new columns on `orders` are additive with defaults. Rollback steps (disable Anonymous Sign-Ins, revert Edge Functions, optionally drop new tables/columns after verifying no guest orders rely on them) are documented at the bottom of the migration file and in `GUEST_CHECKOUT_DEPLOYMENT_CHECKLIST.md`.
