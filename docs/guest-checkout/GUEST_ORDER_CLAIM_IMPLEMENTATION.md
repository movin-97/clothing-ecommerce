# Guest Order Claim Implementation Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Supabase Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`)  
**Date:** 2026-12-22

---

## 1. Problem Addressed

When an existing registered customer checked out via Guest Checkout using their registered email, the resulting order was bound to their anonymous Supabase UUID (`is_guest_order = true`), so it did not appear on their permanent account's **My Orders** page.

## 2. Implemented Solution

### A. Guest Checkout & Order Ownership Preserved
- Guest checkout remains unblocked even if the checkout email belongs to an existing registered account.
- Orders are initially owned by the anonymous user UUID with `is_guest_order = true`, `guest_contact_email`, and `guest_contact_phone` preserved.
- No duplicate accounts or unauthenticated email-existence lookups are performed.

### B. Order Confirmation CTA (`PostPurchaseAccountCard`)
- **File:** [PostPurchaseAccountCard.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/checkout/components/PostPurchaseAccountCard.tsx)
- **Consumer:** [OrderConfirmationClientView.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/(store)/order-confirmation/[orderId]/OrderConfirmationClientView.tsx) (passes `orderId={order.id}`)
- Displays:
  - **"Already have an account?"**
  - **"Sign in to add this order to your existing account and access your order history."**
  - **`SIGN IN & ADD TO MY ORDERS`** linking to `/login?returnUrl=/account/orders?claim=<orderId>`.
- Preserves existing guest order tracking (`/track-order`) and post-purchase anonymous conversion (`updateUser({ email, password })` for new emails).
- Explicitly handles `email_exists` collision without calling `signUp()` or retrying `updateUser()`, guiding the customer directly to sign in and claim the order.

### C. Self-Service Claim UI in My Orders (`ClaimGuestOrderCard`)
- **File:** [ClaimGuestOrderCard.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/orders/components/ClaimGuestOrderCard.tsx)
- **Exported from:** [index.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/orders/index.ts)
- **Integrated into:** [page.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/(store)/account/orders/page.tsx) (rendered only when `user && !isAnonymous`)
- Prefills Order Reference when `?claim=<orderId>` is present.
- Flow:
  1. `request_otp` → sends OTP to original checkout email (zero-enumeration response).
  2. `verify_otp` (`purpose: 'CLAIM'`) → issues single-use, order-scoped `CLAIM` grant.
  3. `claim_order` with permanent user Bearer JWT → atomically transfers order ownership via `claim_guest_order_atomic()`.
- On success: displays *"Your previous guest order has been successfully added to your account."* and refreshes My Orders immediately.

### D. Edge Function Hardening (`guest-order-tracking`)
- **File:** [index.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/guest-order-tracking/index.ts)
- Reuses existing `claim_guest_order_atomic(p_order_id, p_target_user_id, p_grant_id)` RPC and `guest_order_claim_audit` table (no duplicate tables or RPCs created).
- Added defense-in-depth checks inside `claim_order`:
  - Rejects anonymous sessions (`403`).
  - Requires confirmed account email (`email_confirmed_at` present, else `403`).
  - Confirms target order is `is_guest_order = true` (`400`) and unclaimed (`409`).
  - Normalizes and compares `authData.user.email` with `orders.guest_contact_email` (fallback `delivery_address.email`) and rejects mismatches (`403`).
  - Derives destination `p_target_user_id` exclusively from verified JWT `authData.user.id`.

## 3. Existing Database Objects Reused
- `public.orders` columns: `is_guest_order`, `guest_contact_email`, `guest_contact_phone`, `claimed_from_guest_at`, `claimed_by_user_id`
- `public.guest_order_tracking_otps`
- `public.guest_order_tracking_grants`
- `public.guest_order_claim_audit`
- `public.claim_guest_order_atomic(UUID, UUID, UUID)` (`service_role` only)
