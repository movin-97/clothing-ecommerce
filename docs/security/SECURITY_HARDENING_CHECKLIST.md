# Security Hardening Checklist — External Config & Deployment Actions

Items below require your approval or manual configuration in external dashboards (Supabase Cloud, Hosting/Vercel, Razorpay, DNS). **No production deployments or external configuration changes were executed automatically.**

---

## 1. Database Migration & Edge Function Deployment (Approval Required)
- [ ] Start Docker Desktop locally (or use a staging Supabase project) and run Phase 3 RLS/RPC matrix tests across all 8 identities (`anon`, customer, customer with order, `CustomerSupport`, `ProductManager`, `OrderManager`, `FinanceManager`, `SuperAdmin`).
- [ ] Apply [20261222000001_security_audit_rls_hardening.sql](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/migrations/20261222000001_security_audit_rls_hardening.sql) via `supabase db push` after staging verification.
- [ ] Set `ALLOWED_ORIGIN` Edge Function secret in Supabase Cloud (comma-separated exact HTTPS origins, e.g., `https://elavinfashionhub.com,https://www.elavinfashionhub.com`).
- [ ] Redeploy all modified Edge Functions:
  - `supabase functions deploy create-razorpay-order`
  - `supabase functions deploy verify-razorpay-payment`
  - `supabase functions deploy razorpay-webhook`
  - `supabase functions deploy process-razorpay-refund`
  - `supabase functions deploy sync-razorpay-payment`
  - `supabase functions deploy invite-staff-member`
  - `supabase functions deploy download-invoice-pdf`
- [ ] Run Phase 4 Razorpay Test Mode verification against staging Edge Functions (never use live mode for testing).

## 2. Supabase Cloud Auth Dashboard Settings (Local `config.toml` Does NOT Sync Automatically)
- [ ] Enable **Email confirmations** in production Auth settings.
- [ ] Set **Minimum password length** to `10+` with `lower_upper_letters_digits` (or symbols).
- [ ] Enable **Secure password change** (require recent re-authentication).
- [ ] Enable **TOTP Multi-Factor Authentication (MFA)** and mandate it for `SuperAdmin` and `FinanceManager` staff accounts.
- [ ] Configure exact **Site URL** and **Redirect URLs** allowlist (no wildcard redirects).
- [ ] Verify production SMTP provider is configured.

## 3. Hosting, CSP & Live Subdomain Verification
- [ ] Deploy the updated Next.js build (`next.config.ts`, `src/proxy.ts`, `src/lib/supabase/storage.ts`, `ProtectedRoute.tsx`, `zod@4.6.7`, `pnpm-workspace.yaml` overrides).
- [ ] Move `/admin/login` after `/admin/:path*` in `next.config.ts` `headers()` if you want `no-store` specifically on `/admin/login`.
- [ ] Verify live HTTPS headers (`curl -I https://<subdomain>`), redirects, and secure cookies.
- [ ] Roll out a tested `Content-Security-Policy` (start with `Content-Security-Policy-Report-Only`) allowlisting Razorpay Checkout and Supabase domains.
- [ ] Configure WAF / rate limiting on `/login`, `/register`, `/forgot-password`, and Edge Function endpoints.

## 4. Phase 5 Interactive Browser E2E Verification
- [ ] Run interactive browser E2E testing across desktop, tablet, and mobile viewports covering storefront browsing, cart/wishlist, registration/login/logout, checkout + Razorpay Test Mode payment, order history, and admin console CRUD.

## 5. Secrets Hygiene
- [ ] Confirm `.env.local` values are never committed and rotate any credentials previously exposed externally.
