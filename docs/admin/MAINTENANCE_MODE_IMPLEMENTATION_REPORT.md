# Maintenance Mode Implementation Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Date:** 2026-12-23

---

## Changes Applied

1. **[src/app/maintenance/page.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/maintenance/page.tsx):** New branded Maintenance Page outside `(store)` layout (no blocked storefront links, `robots: { index: false, follow: false }`, responsive Warm Ivory & Deep Charcoal design).
2. **[src/proxy.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/proxy.ts):**
   - Expanded `config.matcher` to cover all public storefront routes while excluding Next.js static assets and images/fonts.
   - Reads `store_settings?select=value&key=eq.general` with `cache: 'no-store'` for instant ON/OFF reflection.
   - Redirects non-staff public visitors (`307` with `Cache-Control: no-store, max-age=0`) to `/maintenance`.
   - Always exempts `/admin`, `/auth`, and `/maintenance` (no redirect loops, admin login/dashboard remain accessible).
   - Allows Maintenance Mode bypass **only** for verified active `public.staff_roles` users.
3. **[create-razorpay-order/index.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/create-razorpay-order/index.ts):** Checks `maintenanceMode` in the same `store_settings` `'general'` query and returns `503` for new checkout initiation during maintenance. `razorpay-webhook`, `verify-razorpay-payment`, `sync-razorpay-payment`, and `process-razorpay-refund` remain fully unaffected.
