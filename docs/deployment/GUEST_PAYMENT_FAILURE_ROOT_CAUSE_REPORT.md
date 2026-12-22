# Guest Payment Failure — Root Cause Report

**Date:** 2026-12-22  
**Supabase Project:** `oiagnrfirvhvvjzlnvbo` (`ecommerce-store`, `ap-northeast-1`)  
**Storefront Domain:** `https://elavinfashionhub.elavintechsolution.in`

---

## 1. Exact Runtime Diagnosis (No Guessing)

We invoked the live `create-razorpay-order` Edge Function directly with a real anonymous guest JWT (`is_anonymous: true`), a real published product (`AT-G-698`, ₹445), a valid guest contact/address payload, and `Origin: https://elavinfashionhub.elavintechsolution.in`.

### Live Diagnostic Result
- **Razorpay Mode:** `TEST` (`rzp_test_...`)
- **Guest Auth:** `IS_ANON: true` (real Supabase anonymous session)
- **`create-razorpay-order` HTTP Status:** **`200 OK`**
- **`Access-Control-Allow-Origin`:** `https://elavinfashionhub.elavintechsolution.in`
- **Created `checkout_sessions` Row:** `42e5310a-4491-4905-b51f-f2cfa6a27485` (`status: PAYMENT_PROCESSING`, `is_guest_order: true`, `estimated_total: 555`)
- **Created `payment_attempts` Row:** `e6bff7b8-fb8a-4699-9324-bf6c4dc7be65` (`razorpay_order_id: order_UF3yjCrFZjUsJg`, `amount: 555`, `currency: INR`, `status: CREATED`)

### Database Evidence (`checkout_sessions` Inspection)
There were **zero** prior guest `checkout_sessions` rows from the user's browser — ONLY our diagnostic row (`42e5310a...`). Every earlier session in the database (`2026-12-01` and earlier) had `is_guest_order: false`.

---

## 2. Exact Root Cause(s) Found

| # | Root Cause | Impact | Status |
| :---: | :--- | :--- | :--- |
| **1** | **CORS Origin Rejection During Localhost Testing** — `ALLOWED_ORIGIN` is strictly set to `https://elavinfashionhub.elavintechsolution.in`. When testing Guest Checkout from `http://localhost:3000`, the browser blocks `POST /functions/v1/create-razorpay-order` **before** it reaches `claim_checkout_order_creation` (hence zero guest rows in `checkout_sessions`). | Browser reports payment failure immediately before Razorpay modal opens. | `DEPLOYMENT REQUIRED` (if testing from `localhost:3000`, add it temporarily to `ALLOWED_ORIGIN` or deploy latest code to Netlify) |
| **2** | **Old Build Still Live on Netlify** — `https://elavinfashionhub.elavintechsolution.in/icon.svg` still serves `>A<`, `/track-order` still returns `307`, and `/checkout` does not serve the new Guest Checkout UI. | Cannot test the updated Guest Checkout end-to-end on the exact allowed origin until Netlify deploys the latest code. | `DEPLOYMENT REQUIRED` |
| **3** | **Missing Guest Email in Razorpay `prefill` & Address Snapshot** — Anonymous users have `user.email === undefined`. `CheckoutClientView.tsx` passed `user.email` instead of `selectedAddress.email`, and `create-razorpay-order/index.ts` did not preserve `email` in `normalizedDeliveryAddress`. | Guest email was not prefilled in Razorpay Checkout or pre-populated on `OrderConfirmationClientView` for `PostPurchaseAccountCard`. | `FIXED LOCALLY` (in `CheckoutClientView.tsx` & `create-razorpay-order/index.ts`) |

---

## 3. Files Modified
- [src/app/(store)/checkout/CheckoutClientView.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/(store)/checkout/CheckoutClientView.tsx) — passes `guestEmail` into Razorpay `prefill.email`.
- [supabase/functions/create-razorpay-order/index.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/create-razorpay-order/index.ts) — preserves normalized `email` on `normalizedDeliveryAddress`.

## 4. Exact Unblock Commands
To test Guest Checkout end-to-end right now from **`http://localhost:3000`**, run:
```powershell
pnpm exec supabase secrets set ALLOWED_ORIGIN=https://elavinfashionhub.elavintechsolution.in,http://localhost:3000 --yes --remote
```
*(After testing on Netlify `https://elavinfashionhub.elavintechsolution.in`, reset it back to the single exact production origin `https://elavinfashionhub.elavintechsolution.in`.)*

And push your local changes to trigger the existing Netlify site deploy so `https://elavinfashionhub.elavintechsolution.in/checkout` serves the new build.
