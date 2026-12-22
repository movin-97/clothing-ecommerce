# Staging Deployment Readiness Report — Elavin Fashion Hub / ATELIER Women

**Date:** 2026-12-22  
**Temporary Storefront Domain (HTTPS Verified):** `https://elavinfashionhub.elavintechsolution.in` (`200 OK`, Netlify)  
**Verified Live Headers on Temporary Domain:** `strict-transport-security: max-age=63072000; includeSubDomains; preload`, `x-content-type-options: nosniff`, `x-frame-options: DENY`, `referrer-policy: strict-origin-when-cross-origin`  
**Exact Staging CORS Origin:** `ALLOWED_ORIGIN=https://elavinfashionhub.elavintechsolution.in` (no wildcards, no automatic `www` or extra domains)

---

## 1. Production Protection Confirmation
**No changes were made to Production.**
- **Production Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`, org `gxgwjzgfeurmnhbmjucr`, `ap-northeast-1`, PostgreSQL `17.12.0.000`)
- **Confirmed untouched:** Zero `db push`, zero `functions deploy`, zero `secrets set`, zero `config push`, zero SQL mutations, zero `--prune`.

---

## 2. Staging Project Reference & Creation Steps
**Status:** **NOT CREATED YET** (only 1 project exists in org `clothing-ecommerce` / `gxgwjzgfeurmnhbmjucr`).  
Creating a Supabase project can affect org quota/billing, so create it manually in the Dashboard:

1. Open [Supabase Dashboard](https://supabase.com/dashboard) → select org **`clothing-ecommerce`** (`gxgwjzgfeurmnhbmjucr`).
2. Click **New project**:
   - **Name:** `ecommerce-store-staging`
   - **Database Password:** strong generated password (store in password manager; never commit)
   - **Region:** `ap-northeast-1` (match production)
   - **Postgres Version:** `17.x` (match production)
3. Once created, copy the **staging project ref** (`<STAGING_REF>`) and link the local CLI:
   ```powershell
   pnpm exec supabase link --project-ref <STAGING_REF>
   ```
4. Verify the active target is **NOT** `oiagnrfirvhvvjzlnvbo` before running any command!

*(Note: Verify which Supabase URL the Netlify env var `NEXT_PUBLIC_SUPABASE_URL` on `https://elavinfashionhub.elavintechsolution.in` currently points to before changing its backend environment.)*

---

## 3. Exact CORS & Auth Configuration (No Secrets Exposed)

### CORS (`supabase/functions/_shared/cors.ts`)
- **Secret:** `ALLOWED_ORIGIN=https://elavinfashionhub.elavintechsolution.in`
- Wildcard (`*`) is explicitly stripped and prohibited.
- No automatic `www` or secondary domains are added.
- All 6 browser-callable Edge Functions call `buildCorsHeaders(req)` dynamically and emit `Vary: Origin`.

### Frontend-to-Edge-Function Call Sites Verified
- `src/app/(store)/track-order/page.tsx` → `guest-order-tracking`
- `src/features/admin/services/admin-finance-service.ts` → `process-razorpay-refund`, `sync-razorpay-payment`
- `src/features/admin/services/admin-settings-service.ts` → `invite-staff-member`
- Checkout & invoice services → `create-razorpay-order`, `verify-razorpay-payment`, `download-invoice-pdf`

### Supabase Auth Settings (Staging Dashboard)
- **Site URL:** `https://elavinfashionhub.elavintechsolution.in`
- **Exact Redirect URL Allowlist** (matching actual Next.js routes in `src/app/`):
  - `https://elavinfashionhub.elavintechsolution.in/auth/callback`
  - `https://elavinfashionhub.elavintechsolution.in/auth/verify`
  - `https://elavinfashionhub.elavintechsolution.in/auth/verify/confirm`
  - `https://elavinfashionhub.elavintechsolution.in/reset-password`
  - `https://elavinfashionhub.elavintechsolution.in/account`
  - `https://elavinfashionhub.elavintechsolution.in/account/profile`
- **Auth Hardening Checklist:**
  - [ ] Enable **Anonymous Sign-Ins** (for Guest Checkout)
  - [ ] Enable **CAPTCHA / Cloudflare Turnstile** (protects anonymous sign-in & login)
  - [ ] Enable **Email confirmations**
  - [ ] Enable **Secure password change**
  - [ ] Minimum password length `10` with `lower_upper_letters_digits`
  - [ ] Enable **TOTP MFA** for staff accounts (`SuperAdmin`, `FinanceManager`)

---

## 4. Pending Database Migrations (4 Unapplied)
All 4 are additive/hardening (verified dry-run exit code `0` — zero `DROP TABLE` or data deletions):
1. `20261201000004_coupon_usage_reservations.sql`
2. `20261202000001_storefront_pagination_return_window.sql`
3. `20261222000001_security_audit_rls_hardening.sql`
4. `20261222000002_guest_checkout_and_tracking.sql`

### Staging DB Deployment Commands (Run ONLY After Linking `<STAGING_REF>`)
```powershell
pnpm exec supabase migration list --remote
pnpm exec supabase db push --dry-run --remote
pnpm exec supabase db push --yes --remote
pnpm exec supabase migration list --remote
```

---

## 5. Edge Function Inventory & Deployment Commands (All 8 Functions)
1. `create-razorpay-order` (`verify_jwt = false`, in-handler JWT check)
2. `verify-razorpay-payment` (`verify_jwt = false`, in-handler JWT + HMAC check)
3. `razorpay-webhook` (`verify_jwt = false`, raw-body HMAC check)
4. `sync-razorpay-payment` (`verify_jwt = true`)
5. `process-razorpay-refund` (`verify_jwt = true`)
6. `invite-staff-member` (`verify_jwt = true`)
7. `download-invoice-pdf` (`verify_jwt = true`)
8. `guest-order-tracking` (`verify_jwt = false`, OTP/grant + in-handler JWT for `claim_order`)

### API-Based Deployment (No Docker Required; Never Use `--prune`)
```powershell
pnpm exec supabase functions deploy --use-api --yes --remote
pnpm exec supabase functions list --remote
```

---

## 6. Required Staging Secrets Inventory (Names Only)
| Secret Name | Used By | Staging Requirement |
| :--- | :--- | :--- |
| `ALLOWED_ORIGIN` | All browser-callable Edge Functions | `https://elavinfashionhub.elavintechsolution.in` |
| `GUEST_OTP_SECRET` | `guest-order-tracking` | Generate `>=32` random bytes; never expose |
| `GUEST_OTP_DELIVERY_WEBHOOK_URL` | `guest-order-tracking` | Real staging email/SMS relay webhook (OTP delivery is **not** live until configured) |
| `GUEST_OTP_DELIVERY_SECRET` | `guest-order-tracking` | Optional bearer token for delivery webhook |
| `RAZORPAY_KEY_ID` | Payment Edge Functions | **Test Mode only** (`rzp_test_...`) |
| `RAZORPAY_KEY_SECRET` | Payment Edge Functions | **Test Mode only** |
| `RAZORPAY_WEBHOOK_SECRET` | `razorpay-webhook` | Staging webhook secret from Razorpay Test Mode |

```powershell
# Store values in a temporary gitignored file, never print them:
pnpm exec supabase secrets set --env-file .env.staging.secrets --remote
pnpm exec supabase secrets list --remote
```

---

## 7. Staging E2E Test Plan (No Real Customer Data / Live Payments)
1. **Identities:** Anonymous visitor, Guest A, Guest B, Registered Customer A, Registered Customer B, `CustomerSupport`, `ProductManager`, `OrderManager`, `FinanceManager`, `SuperAdmin`.
2. **RLS & RPC Matrix:** Verify Guest A ≠ Guest B, Customer A ≠ Customer B, customers blocked from `stock_movements`, `store_settings` writes, `get_dashboard_product_counts()`, `next_invoice_number()`, legacy `increment_coupon_usage(uuid, uuid)`, `guest_order_tracking_otps`, and `guest_order_tracking_grants`.
3. **Journeys (Razorpay Test Mode):**
   - New Guest Checkout → Payment → Order Confirmation → Optional `Create My Account` (`updateUser()`).
   - Existing Customer Login → Saved Address → Checkout → My Orders.
   - Guest Cart → Existing Login → Deterministic Cart Merge → Checkout.
   - Cross-Device `/track-order` → OTP Request → Wrong/Expired/Valid OTP → Minimal Non-PII View → Revoke.
   - Verified Guest Order Claim by Existing Account → `Claimed` badge in `/admin/orders`.
   - Admin Order Management → Filter `Guest` / `Registered` / `Claimed` → Status → Ship → Invoice.

## 8. Rollback Plan
1. Keep Netlify env vars pointed at production (`oiagnrfirvhvvjzlnvbo`) until staging passes 100% of Section 7.
2. On staging, disable Anonymous Sign-Ins or redeploy previous Edge Function versions as needed.
3. All 4 pending migrations are additive; SQL rollback statements for `20261222000002` are commented at the bottom of the file.
