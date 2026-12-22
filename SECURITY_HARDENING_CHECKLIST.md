# Security Hardening Checklist — External Config & Deployment Actions

Items below require manual approval, staging verification, or changes in external dashboards/infrastructure (Supabase Cloud, Hosting/Vercel, Razorpay, DNS). **None of these external changes were executed automatically.**

---

## 1. Database & Edge Function Deployment (Priority: Immediate)
- [ ] Review and test [20261222000001_security_audit_rls_hardening.sql](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/migrations/20261222000001_security_audit_rls_hardening.sql) in a staging/local Supabase instance, then apply to production with `supabase db push`.
- [ ] Confirm with a non-staff `authenticated` JWT that:
  - `SELECT` and `INSERT` on `public.stock_movements` are denied.
  - `SELECT` / RPC call to `get_dashboard_product_counts()` throws `Forbidden`.
  - RPC call to `next_invoice_number()` throws `Forbidden`.
  - Calling `increment_coupon_usage(uuid, uuid)` is rejected.
- [ ] Redeploy all modified Supabase Edge Functions:
  - `supabase functions deploy invite-staff-member`
  - `supabase functions deploy sync-razorpay-payment`
  - `supabase functions deploy verify-razorpay-payment`
  - `supabase functions deploy razorpay-webhook`
  - `supabase functions deploy download-invoice-pdf`
  - `supabase functions deploy process-razorpay-refund`

## 2. Supabase Cloud Auth & Dashboard Settings (SEC-007)
- [ ] Enable **Email confirmations** (`enable_confirmations = true`) in production Auth settings if not already enabled.
- [ ] Set **Minimum password length** to `10+` and require `lower_upper_letters_digits` (or symbols).
- [ ] Enable **Secure password change** (require recent sign-in/re-authentication).
- [ ] Enable **TOTP Multi-Factor Authentication (MFA)** and mandate it for all `SuperAdmin` and `FinanceManager` staff accounts.
- [ ] Configure **Site URL** and exact **Redirect URLs** allowlist for production and staging domains (no wildcard redirects).
- [ ] Verify production SMTP provider is configured (avoid default low-rate-limit Supabase mailer).

## 3. Edge Function CORS & Rate Limiting (SEC-022)
- [ ] Configure `ALLOWED_ORIGIN` Edge Function secret(s) with exact production/staging storefront origins and replace `Access-Control-Allow-Origin: '*'` on authenticated functions.
- [ ] Add upstream rate limiting (e.g., Cloudflare / WAF / Vercel Firewall) on `/login`, `/register`, `/forgot-password`, and Razorpay Edge Function endpoints.

## 4. Server-Side Route Middleware (SEC-004)
- [ ] Wire Next.js 16 `src/proxy.ts` (calling `updateSession` from `src/lib/supabase/middleware.ts`) to refresh Supabase SSR cookies and redirect unauthenticated requests away from `/admin/*` (excluding `/admin/login`) and `/account/*`. Test carefully against static/ISR caching before deploying.

## 5. Content Security Policy (CSP) & Hosting Headers
- [ ] Deploy the updated `next.config.ts` and verify response headers on the live subdomain (`curl -I https://<subdomain>`).
- [ ] Add a tested `Content-Security-Policy` header (starting in `Content-Security-Policy-Report-Only`) allowlisting:
  - `script-src 'self' https://checkout.razorpay.com` (plus Next.js inline/nonce strategy)
  - `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.razorpay.com https://lumberjack.razorpay.com`
  - `frame-src https://api.razorpay.com https://checkout.razorpay.com`
  - `img-src 'self' data: https://*.supabase.co https://images.unsplash.com https://elavinfashionhub.com`

## 6. Dependency Upgrades (SEC-005, SEC-006, SEC-017)
- [ ] Address `cross-spawn` (`<7.1.1`, Critical/High) via `pnpm.overrides` (`"cross-spawn": ">=7.1.1"`) and run full build/lint regression tests.
- [ ] Address `minimatch` (`<11.0.8`, Moderate) via updated dev dependencies or compatible override.
- [ ] Schedule a dedicated upgrade task for `zod` (`3.x` → `>=4.6.6`, High) with full schema compatibility testing.
- [ ] Re-run `pnpm audit` after each upgrade to verify advisory counts drop.

## 7. Storage & Data Hygiene (SEC-023, SEC-024)
- [ ] If SVGs are not strictly required in `brand-assets`, remove `image/svg+xml` from allowed MIME types in both Supabase Storage and `src/lib/supabase/storage.ts`.
- [ ] Never store secret API keys or webhook secrets in `public.store_settings` (keep public `SELECT` scoped to public storefront keys only).
- [ ] Confirm `.env.local` contains no secrets leaked into client bundles (`NEXT_PUBLIC_*` only for public Supabase URL/anon key, Razorpay key ID, and site URL).

## 8. Test Maintenance (SEC-025)
- [ ] Update the regex in `supabase/functions/_shared/payment-order-coordinator.test.mjs` line 191 from `/finErr \|\| !finalizedOrderId/` to `/finErr \|\| !paidOrderId/` to match the refactored `razorpay-webhook/index.ts`.
