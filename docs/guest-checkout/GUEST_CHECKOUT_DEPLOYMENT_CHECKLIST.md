# Guest Checkout Deployment Checklist — Elavin Fashion Hub / ATELIER Women

**Important:** No migrations, Edge Functions, or Supabase Cloud Auth settings were deployed automatically. Review and approve each step below before rollout.

---

## 1. Supabase Cloud Auth Configuration (Manual Dashboard Steps)
- [ ] Enable **Anonymous Sign-Ins** (`Authentication → Providers → Anonymous Sign-Ins`).
- [ ] Enable **CAPTCHA / Cloudflare Turnstile** protection on Auth endpoints to prevent automated anonymous session abuse.
- [ ] Configure anonymous sign-in **rate limits** (`Authentication → Rate Limits`).
- [ ] Schedule periodic cleanup of abandoned anonymous users (`auth.users` where `is_anonymous = true` AND no rows in `public.orders` AND `created_at < now() - interval '30 days'`). **Never delete anonymous users associated with orders.**

## 2. Database Migration
- [ ] Review and test [20261222000002_guest_checkout_and_tracking.sql](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/migrations/20261222000002_guest_checkout_and_tracking.sql) in staging.
- [ ] Apply via `supabase db push`.
- [ ] Verify RLS denies `anon` / `authenticated` direct reads on `guest_order_tracking_otps` and `guest_order_tracking_grants`.

## 3. Edge Function Secrets & Deployment
- [ ] Generate and set a strong server-only secret (`>=32` random bytes):
  - `supabase secrets set GUEST_OTP_SECRET=<strong-random-hex>`
- [ ] Configure your email/SMS delivery webhook (e.g., Resend / SMTP relay / MSG91 / Twilio):
  - `supabase secrets set GUEST_OTP_DELIVERY_WEBHOOK_URL=https://...`
  - `supabase secrets set GUEST_OTP_DELIVERY_SECRET=<webhook-bearer-secret>`
- [ ] Deploy Edge Functions:
  - `supabase functions deploy create-razorpay-order`
  - `supabase functions deploy guest-order-tracking`

## 4. Next.js Application Deployment & Staging Verification
- [ ] Deploy updated Next.js build.
- [ ] Verify in **Razorpay Test Mode**:
  1. Unauthenticated shopper sees `Continue as Guest` and `Sign In to Existing Account` on `/checkout`.
  2. Guest completes checkout without creating an account; order shows `Guest` badge in `/admin/orders`.
  3. Order confirmation shows optional **Create My Account** card using `updateUser()`.
  4. Cross-device `/track-order` sends OTP, verifies code, displays minimal non-PII status, and revokes on `End Tracking Session`.
  5. Existing registered customer login, saved addresses, cart merge, and order history continue working unchanged.

## 5. Rollback Plan
1. Disable **Anonymous Sign-Ins** in Supabase Cloud Auth Dashboard.
2. Revert `CheckoutClientView.tsx` if immediate UI fallback is required.
3. All new columns on `public.orders` and `public.checkout_sessions` are additive with safe defaults, so existing registered customer flows continue unaffected even without dropping them.
4. Full SQL rollback statements are commented at the bottom of `20261222000002_guest_checkout_and_tracking.sql`.
