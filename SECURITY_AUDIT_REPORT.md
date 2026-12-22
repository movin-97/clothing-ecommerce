# Security Audit Report — Elavin Fashion Hub / ATELIER Women

**Audit Date:** 2026-12-22  
**Scope:** Local workspace (`c:\Users\MovinD\Desktop\new\clothing-ecommerce`) — Next.js App Router storefront & admin console, Supabase PostgreSQL migrations & RLS policies, Supabase Storage configuration, Supabase Edge Functions, authentication/RBAC guards, Razorpay payment/refund flows, and dependencies.  
**Hosted Subdomain Status:** Not provided (`[INSERT YOUR SUBDOMAIN URL]`). No live production scanning or intrusive testing was performed. All verification was conducted statically and via local non-destructive checks.  
**Assessment Basis:** OWASP Top 10 (2021), OWASP ASVS v4.0, Supabase RLS & Edge Function security best practices, Razorpay server-side verification guidelines, and repository `AGENTS.md` / `security-review` standards.

---

## 1. Detected Technology Stack & Architecture

| Layer | Technology / Details |
| :--- | :--- |
| **Framework** | Next.js `^16.4.5` (App Router, React `^19.3.1`, TypeScript `^5.7.3`) |
| **Styling / UI** | Tailwind CSS `^4.0.9`, Lucide Icons |
| **Validation / State** | Zod `^3.24.2`, TanStack React Query `^5.108.4` |
| **Backend & Database** | Supabase Cloud (Auth, PostgreSQL 17, RLS, Storage, Deno 2 Edge Functions) |
| **Payment Gateway** | Razorpay (server-side Edge Functions + HMAC-SHA256 webhook verification) |
| **Package Manager** | `pnpm` (lockfile committed) |
| **API Routes** | None in `src/app/api/*` (all privileged server operations live in `supabase/functions/*`) |
| **Edge Functions (7)** | `create-razorpay-order`, `verify-razorpay-payment`, `razorpay-webhook`, `process-razorpay-refund`, `sync-razorpay-payment`, `invite-staff-member`, `download-invoice-pdf` |
| **Storage Buckets (5)** | `product-media` (public), `brand-assets` (public), `user-uploads` (private), `system-exports` (private), `supplier-invoices` (private) |

### Key Trust Boundaries
1. **Browser (untrusted)** → Next.js App Router (RSC / client components) → Supabase PostgREST (`anon` / `authenticated` JWT, bounded by RLS).
2. **Browser (untrusted)** → Supabase Edge Functions (`create-razorpay-order`, `verify-razorpay-payment`, `sync-razorpay-payment`, `process-razorpay-refund`, `invite-staff-member`, `download-invoice-pdf`).
3. **Razorpay (external webhook)** → `razorpay-webhook` (verified via raw-body HMAC-SHA256 `x-razorpay-signature`).
4. **Supabase Edge Functions / Service Role (privileged)** → PostgreSQL `SECURITY DEFINER` RPCs (bypasses RLS; must enforce auth/RBAC/idempotency).

### Positive Security Controls Observed
- Clean separation of `src/lib/supabase/client.ts`, `server.ts`, and `admin.ts` (`import 'server-only'`).
- No Next.js API routes bypassing architecture rules.
- `create-razorpay-order` strictly ignores client-supplied prices, computes GST-inclusive totals and discounts server-side in integer paise, validates stock and shipping quotes via RPC, and uses checkout session claims to prevent duplicate gateway orders.
- `finalize_checkout_order` requires `auth.role() = 'service_role'` and a matching `CAPTURED` `payment_attempts` row with exact amount/currency match.
- `process-razorpay-refund` enforces active staff + `PAYMENT_REFUND_EXECUTE`, integer paise arithmetic, and atomic per-order refund reservation (`reserve_razorpay_refund`).
- `CmsPageRenderer.tsx` escapes `<` as `\u003c` in its single `dangerouslySetInnerHTML` JSON-LD usage.
- No hardcoded service role keys, Razorpay secrets, or webhook secrets found in `src/`.
- `src/lib/config/site-url.ts` implements strong `sanitizeInternalRedirectPath()` open-redirect defense.

---

## 2. Executive Summary of Findings

| Severity | Count |
| :--- | :---: |
| **Critical** | 1 |
| **High** | 6 |
| **Medium** | 11 |
| **Low** | 6 |
| **Informational** | 1 |
| **Total** | **25** |

*(Includes 1 critical, 3 high, and 2 moderate dependency advisories reported by `pnpm audit` grouped/listed clearly below.)*

---

## 3. Detailed Findings

### SEC-001 — Permissive RLS on `public.stock_movements` (Arbitrary Read & Forged Inserts)
- **Severity:** **Critical**
- **Category:** Broken Access Control / Database Security (OWASP A01)
- **Affected File:** `supabase/migrations/20261125000001_stock_movements_and_inventory_atomic.sql` (lines 52–65)
- **Verification Status:** Verified (static inspection of migration SQL)
- **Technical Explanation:** Policies `staff_read_stock_movements` (`FOR SELECT TO authenticated USING (true)`) and `staff_insert_stock_movements` (`FOR INSERT TO authenticated WITH CHECK (true)`) override the stricter staff-only policy from `20261124000002` because PostgreSQL RLS policies are OR-combined.
- **Exploitation:** Any logged-in customer can query all warehouse stock movements (SKUs, stock deltas, staff IDs, GRN numbers, damage notes) and insert forged ledger records directly via the Supabase client.
- **Business Impact:** Integrity compromise of inventory audit trail and exposure of internal operational/procurement data.
- **Recommended Remediation:** Drop both permissive policies and replace with `is_staff()` for `SELECT`, and `has_permission('INVENTORY_ADJUST') OR is_super_admin()` (plus `service_role`) for `INSERT` via a new migration.
- **Suggested Validation Test:** Execute `SELECT`/`INSERT` on `stock_movements` as a non-staff `authenticated` customer JWT; assert `0` rows returned / `42501` RLS violation.

### SEC-002 — Staff Privilege Escalation in `invite-staff-member`
- **Severity:** **High**
- **Category:** Broken Access Control / Privilege Escalation (OWASP A01)
- **Affected File:** `supabase/functions/invite-staff-member/index.ts` (lines 146–217)
- **Verification Status:** Verified (static code audit)
- **Technical Explanation:** A non-`SuperAdmin` caller holding only `STAFF_INVITE` can:
  1. Pass an arbitrary `permissions` array (line 154) granting the invited/updated account permissions the caller does not hold (e.g., `ROLE_MANAGE`, `STAFF_MANAGE`, `PAYMENT_REFUND_EXECUTE`).
  2. Supply an existing `SuperAdmin`'s email with a lower role (e.g., `CustomerSupport`), and the handler upserts/modifies `profiles` and `staff_roles` without checking whether the target is already a `SuperAdmin`.
  3. Supply weak passwords when creating staff accounts directly (no length/complexity check).
  4. Rely on unpaginated `listUsers()` (default page size 50) when checking existing users.
- **Exploitation:** Compromised or malicious `STAFF_INVITE` account invites a colluding account with full permission array (`['STAFF_MANAGE', 'PAYMENT_REFUND_EXECUTE', ...]`) bypassing the `SuperAdmin` check.
- **Business Impact:** Full administrative takeover of store settings, refunds, orders, and customer data.
- **Recommended Remediation:** Restrict custom `permissions` strictly to `SuperAdmin` (and validate against an allowlist). Non-`SuperAdmin` callers must assign only `DEFAULT_ROLE_PERMISSIONS[role]`. Block modifying any existing `SuperAdmin` account unless caller is `SuperAdmin`. Enforce minimum password length (12+ chars) when `password` is supplied.

### SEC-003 — Missing Amount, Currency & Order-ID Validation in `sync-razorpay-payment` (Captured Path)
- **Severity:** **High**
- **Category:** Payment Security / Business Logic (OWASP A04 / A08)
- **Affected File:** `supabase/functions/sync-razorpay-payment/index.ts` (lines 228–231, 282–285)
- **Verification Status:** Verified (static code audit)
- **Technical Explanation:** While the `authorizedPayment` path verifies `order_id`, `isExactPaiseMatch`, and `currency === 'INR'`, the `capturedPayment` path unconditionally marks `orders.payment_status = 'PAID'` and `order_status = 'CONFIRMED'` without checking amount, currency, or `order_id`.
- **Exploitation:** If a gateway response contains a captured payment with a mismatched amount, non-INR currency, or different order ID, the order is erroneously confirmed as `PAID`.
- **Business Impact:** Underpaid or mismatched orders fulfilled as paid.
- **Recommended Remediation:** Enforce `order_id === order.razorpay_order_id`, `isExactPaiseMatch(orderAmountPaise, payment.amount)`, and `currency === 'INR'` before setting `reconciledStatus = 'PAID'`.

### SEC-004 — Missing Server-Side Middleware / Route Protection (`src/middleware.ts` absent)
- **Severity:** **High**
- **Category:** Authentication & Authorization / Defense-in-Depth (OWASP A01 / A07)
- **Affected Files:** `src/lib/supabase/middleware.ts` (unused), `src/app/admin/layout.tsx` (client-side redirect only)
- **Verification Status:** Verified (no `middleware.ts` or `proxy.ts` exists in `src/`)
- **Technical Explanation:** `updateSession()` in `src/lib/supabase/middleware.ts` is never invoked. Server-side Supabase auth tokens are not refreshed on navigation, and `/admin/*` relies purely on a client-side `useEffect` redirect in `AdminShell`. (Data remains protected by PostgreSQL RLS where properly configured.)
- **Exploitation:** Direct requests to `/admin/*` return the admin page JS/HTML shell to unauthenticated visitors before client-side redirect occurs, and stale session cookies aren't refreshed at the edge.
- **Business Impact:** Weakened defense-in-depth and potential exposure of admin UI structure/metadata.
- **Recommended Remediation:** Wire Next.js 16 `src/proxy.ts` (or `middleware.ts` per Next.js 16 convention) to refresh Supabase sessions and enforce server-side redirects for `/admin/*` (excluding `/admin/login`) and `/account/*`. Requires testing with live Supabase auth cookies before production rollout.

### SEC-005 — Vulnerable Transitive Dependency: `cross-spawn` (Critical/High)
- **Severity:** **Critical** (GHSA-ghv9-86vm-4v8m) / **High** (GHSA-m6qr-m48x-3xhh, GHSA-w3gc-668g-rf8f)
- **Category:** Dependencies & Supply Chain (OWASP A06)
- **Affected Package:** `cross-spawn >=7.0.0 <7.1.1` (transitive dev dependency)
- **Verification Status:** Verified (`pnpm audit --json`)
- **Technical Explanation:** Known Windows command/argument injection vulnerabilities in `cross-spawn <7.1.1`.
- **Business Impact:** Local/CI dev-tooling command injection risk on Windows if untrusted arguments are passed to spawned processes.
- **Recommended Remediation:** Upgrade `cross-spawn` to `>=7.1.1` via `pnpm.overrides` or updating the parent dev dependency, then re-run `pnpm run build` and `pnpm audit`.

### SEC-006 — Vulnerable Direct Dependency: `zod <4.6.6` (High)
- **Severity:** **High** (GHSA-mrhx-c7xc-m3w5)
- **Category:** Dependencies & Supply Chain (OWASP A06)
- **Affected Package:** `zod ^3.24.2` (`package.json`)
- **Verification Status:** Verified (`pnpm audit --json`)
- **Technical Explanation:** Zod versions `<4.6.6` can exhaust memory while validating oversized constrained collections.
- **Business Impact:** Potential Denial of Service (memory exhaustion) on endpoints validating untrusted arrays/collections.
- **Recommended Remediation:** Major version upgrade (`zod` v3 → v4) requires schema compatibility testing across the repo; schedule as an approved upgrade task. In the interim, enforce request body size limits and explicit array length caps at API/Edge Function boundaries.

### SEC-007 — Weak Local Auth Configuration (`supabase/config.toml`)
- **Severity:** **High**
- **Category:** Authentication & Identity Security (OWASP A07)
- **Affected File:** `supabase/config.toml` (lines 201–204, 246–248, 327–329)
- **Verification Status:** Verified (static inspection)
- **Technical Explanation:**
  - `minimum_password_length = 6` and `password_requirements = ""` (weak password policy).
  - `enable_confirmations = false` (unverified emails can sign in immediately).
  - `secure_password_change = false` (password change does not require recent authentication).
  - MFA TOTP is disabled (`enroll_enabled = false`, `verify_enabled = false`).
- **Business Impact:** Increased risk of credential stuffing, weak passwords, and unauthorized account takeover (especially for staff/admin accounts).
- **Recommended Remediation:** Harden `supabase/config.toml` (`minimum_password_length = 10`, `password_requirements = "lower_upper_letters_digits"`, `secure_password_change = true`). Verify and enable equivalent settings + MFA for staff in the hosted Supabase Dashboard.

### SEC-008 — Missing Global HTTP Security Headers (`next.config.ts`)
- **Severity:** **Medium**
- **Category:** Infrastructure & Frontend Security (OWASP A05)
- **Affected File:** `next.config.ts` (lines 23–49)
- **Verification Status:** Verified (static inspection)
- **Technical Explanation:** Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`, `Content-Security-Policy`) are not configured globally. Only `/auth/:path*` sets headers, and actual auth pages live at `/login`, `/register`, `/forgot-password`, `/reset-password`, `/verify-email`, and `/admin/login`.
- **Business Impact:** Increased exposure to clickjacking, MIME sniffing, referrer leakage, and protocol downgrade attacks.
- **Recommended Remediation:** Add baseline security headers across `/:path*`, auth no-store headers on actual auth routes, and `X-Robots-Tag: noindex, nofollow` on private routes (`/admin/:path*`, `/account/:path*`, `/checkout/:path*`). Configure a tested CSP in `SECURITY_HARDENING_CHECKLIST.md`.

### SEC-009 — Unrestricted `images.remotePatterns` (`hostname: '**'` incl. HTTP)
- **Severity:** **Medium**
- **Category:** Infrastructure & SSRF Risk (OWASP A10)
- **Affected File:** `next.config.ts` (lines 8–17)
- **Verification Status:** Verified (static inspection)
- **Technical Explanation:** Next.js Image Optimization allows `hostname: '**'` over both `https` and `http`.
- **Business Impact:** Expands the image optimizer proxy attack surface and permits unencrypted HTTP image origins.
- **Recommended Remediation:** Remove the `http://**` pattern and restrict `remotePatterns` to trusted HTTPS domains (Supabase storage host + verified CDN/image hosts).

### SEC-010 — PostgREST Filter Injection & Missing Currency Check in `razorpay-webhook`
- **Severity:** **Medium**
- **Category:** Injection / Payment Security (OWASP A03 / A08)
- **Affected File:** `supabase/functions/razorpay-webhook/index.ts` (lines 108, 473)
- **Verification Status:** Verified (static code audit)
- **Technical Explanation:**
  1. Line 108 interpolates `eventId` (from `x-razorpay-event-id` header or JSON body) directly into `.or(\`id.eq.${eventId},razorpay_event_id.eq.${eventId}\`)`. Even though HMAC-verified, PostgREST filter strings must never interpolate unvalidated input.
  2. Line 473 legacy orders fallback checks `isExactPaiseMatch` without checking `currency === 'INR'`.
- **Recommended Remediation:** Validate `eventId` strictly and replace `.or(...)` with separate `.eq()` queries. Verify `currency === 'INR'` in the legacy orders fallback.

### SEC-011 — Missing Currency & Order-ID Check in `verify-razorpay-payment` Legacy Branch
- **Severity:** **Medium**
- **Category:** Payment Security (OWASP A08)
- **Affected File:** `supabase/functions/verify-razorpay-payment/index.ts` (line 747)
- **Verification Status:** Verified (static code audit)
- **Technical Explanation:** Branch B (legacy order reconciliation) checks `isExactPaiseMatch(expectedPaise, Number(captured.amount))` without checking `captured.currency === 'INR'` or `captured.order_id === order.razorpay_order_id`.
- **Recommended Remediation:** Enforce `order_id` and `currency === 'INR'` checks alongside `isExactPaiseMatch`.

### SEC-012 — Over-Privileged Staff Access & SSRF Risk in `download-invoice-pdf`
- **Severity:** **Medium**
- **Category:** Broken Access Control / SSRF (OWASP A01 / A10)
- **Affected File:** `supabase/functions/download-invoice-pdf/index.ts` (lines 217, 637–644)
- **Verification Status:** Verified (static code audit)
- **Technical Explanation:**
  1. Any active staff member (`is_active = true`), regardless of role/permissions (e.g., `MarketingManager`, `ProductManager`), can download any customer's tax invoice PDF containing PII (name, phone, billing/shipping address).
  2. `fetch(snapshot.seller.logoUrl)` performs an outbound HTTP request without validating protocol (`https:`) or blocking private/localhost IPs.
- **Recommended Remediation:** Require `SuperAdmin`, `OrderManager`, `FinanceManager`, `CustomerSupport`, or permission `ORDER_VIEW` / `PAYMENT_VIEW` / `FINANCE_REPORT_VIEW`. Validate `logoUrl` is HTTPS and non-private before fetching.

### SEC-013 — Over-Broad Staff Write Policies on `store_settings` and `profiles`
- **Severity:** **Medium**
- **Category:** Broken Access Control (OWASP A01)
- **Affected File:** `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` (lines 442–455)
- **Verification Status:** Verified (static inspection)
- **Technical Explanation:** `store_settings` grants `FOR ALL` to any `is_staff()` member (allowing e.g. `CustomerSupport` or `Analyst` to edit tax/GST/shipping/payment settings). `profiles` grants `FOR UPDATE` to any `is_staff()` member rather than `CUSTOMER_EDIT` or `SuperAdmin`.
- **Recommended Remediation:** Restrict `store_settings` mutations to `has_permission('STORE_SETTINGS_EDIT') OR is_super_admin()`, and `profiles` staff updates to `has_permission('CUSTOMER_EDIT') OR is_super_admin()`.

### SEC-014 — Unprotected `SECURITY DEFINER` RPCs: `get_dashboard_product_counts` & `next_invoice_number`
- **Severity:** **Medium**
- **Category:** Broken Access Control / Business Logic (OWASP A01)
- **Affected File:** `supabase/migrations/20261118000007_security_and_rls_hardening.sql` (lines 1299–1326, 1370–1399)
- **Verification Status:** Verified (static inspection)
- **Technical Explanation:** Both functions are `SECURITY DEFINER` and granted to `authenticated` with no internal `is_staff()` / permission check. Any logged-in customer can read internal draft/archived/low-stock/out-of-stock product counts, or repeatedly call `next_invoice_number()` to create gaps in the GST invoice sequence.
- **Recommended Remediation:** Enforce `is_staff()` inside `get_dashboard_product_counts()`, and require `OrderManager`, `FinanceManager`, `is_super_admin()`, or `service_role` inside `next_invoice_number()`.

### SEC-015 — Arbitrary-UUID RBAC Helper Overloads Exposed to `anon`
- **Severity:** **Medium**
- **Category:** Information Disclosure / Enumeration (OWASP A01)
- **Affected File:** `supabase/migrations/20261118000007_security_and_rls_hardening.sql` (lines 168–177)
- **Verification Status:** Verified (static inspection)
- **Technical Explanation:** `is_staff(UUID)`, `has_role(TEXT, UUID)`, `has_role(UUID, TEXT)`, `is_super_admin(UUID)`, `has_permission(TEXT, UUID)`, and `has_permission(UUID, TEXT)` are granted to `anon`, permitting unauthenticated callers to probe whether arbitrary UUIDs belong to staff or SuperAdmins.
- **Recommended Remediation:** Revoke `EXECUTE` on the arbitrary-UUID overloads from `PUBLIC` and `anon`.

### SEC-016 — Client-Side Storage Validation Bypass & Missing Path Sanitization
- **Severity:** **Medium**
- **Category:** File Upload Security (OWASP A04)
- **Affected File:** `src/lib/supabase/storage.ts` (lines 87–92, 140–160)
- **Verification Status:** Verified (static code audit)
- **Technical Explanation:**
  1. `if (file.type && !config.allowedMimeTypes.includes(file.type))` allows files with an empty MIME type (`""`) to bypass client-side validation.
  2. `uploadStorageFile()` does not reject path traversal segments (`..`), backslashes, null bytes, or leading slashes in `path`.
- **Recommended Remediation:** Fail closed when `file.type` is empty/missing and validate `path` against traversal patterns before upload.

### SEC-017 — Vulnerable Transitive Dependency: `minimatch` (Moderate, 2 advisories)
- **Severity:** **Medium** (GHSA-g3hv-75wg-m249, GHSA-c859-jr93-m5j4)
- **Category:** Dependencies & Supply Chain (OWASP A06)
- **Affected Package:** `minimatch >=7.0.0 <11.0.8`
- **Verification Status:** Verified (`pnpm audit --json`)
- **Recommended Remediation:** Update parent dev tooling or apply compatible `pnpm.overrides` once verified not to break ESLint/Next.js builds.

### SEC-018 — `.gitignore` Missing `.env`, `.env.production`, `.env.staging`
- **Severity:** **Medium**
- **Category:** Secrets Management (OWASP A02 / A05)
- **Affected File:** `.gitignore` (lines 21–25)
- **Verification Status:** Verified (static inspection)
- **Technical Explanation:** `.gitignore` ignores `.env*.local` but not `.env`, `.env.production`, or `.env.staging`.
- **Recommended Remediation:** Add `.env`, `.env.*`, and `!.env.example` to `.gitignore`.

### SEC-019 — `getSafeReturnUrl()` Missing Control Character & Origin Parsing Check
- **Severity:** **Low**
- **Category:** Open Redirect Defense (OWASP A01)
- **Affected File:** `src/features/authentication/components/ProtectedRoute.tsx` (lines 16–22)
- **Verification Status:** Verified (static code audit)
- **Technical Explanation:** Checks only `startsWith('/')`, `!startsWith('//')`, and `!includes('\\')` without rejecting ASCII control chars or validating parsed origin.
- **Recommended Remediation:** Delegate to `sanitizeInternalRedirectPath()` from `@/lib/config/site-url`.

### SEC-020 — Legacy 2-arg `increment_coupon_usage(UUID, UUID)` Still Granted to `authenticated`
- **Severity:** **Low**
- **Category:** Business Logic / Least Privilege (OWASP A01)
- **Affected File:** `supabase/migrations/20261118000007_security_and_rls_hardening.sql` (line 1213)
- **Verification Status:** Verified (static inspection)
- **Technical Explanation:** Later migration `20261201000004` revoked the 4-arg UUID overload, leaving the 2-arg `increment_coupon_usage(UUID, UUID)` potentially executable by `authenticated` users.
- **Recommended Remediation:** Revoke `EXECUTE` on `increment_coupon_usage(UUID, UUID)` from `PUBLIC, anon, authenticated`.

### SEC-021 — Raw Internal Error Messages Returned in Edge Function 500 Responses
- **Severity:** **Low**
- **Category:** Information Disclosure (OWASP A05)
- **Affected Files:** `supabase/functions/verify-razorpay-payment/index.ts` (line 782), `sync-razorpay-payment/index.ts` (line 374), `process-razorpay-refund/index.ts` (line 613), `invite-staff-member/index.ts` (line 250)
- **Verification Status:** Verified (static code audit)
- **Recommended Remediation:** Log full errors server-side and return generic user-safe error messages in 500 responses.

### SEC-022 — Wildcard CORS (`Access-Control-Allow-Origin: *`) on Authenticated Edge Functions
- **Severity:** **Low**
- **Category:** Infrastructure / CORS (OWASP A05)
- **Affected Files:** `create-razorpay-order`, `verify-razorpay-payment`, `process-razorpay-refund`, `sync-razorpay-payment`, `invite-staff-member`, `download-invoice-pdf`
- **Verification Status:** Verified (static code audit)
- **Technical Explanation:** Because these functions authenticate via Bearer tokens (not cookies), classic CSRF is mitigated, but wildcard CORS widens browser-based cross-origin attack surface.
- **Recommended Remediation:** Configure `ALLOWED_ORIGIN` env secret in Supabase Edge Functions and restrict `Access-Control-Allow-Origin` to the configured storefront/admin origin(s).

### SEC-023 — SVG Allowed in `brand-assets` Public Bucket
- **Severity:** **Low**
- **Category:** File Upload / Stored XSS (OWASP A03)
- **Affected File:** `supabase/migrations/20261118000003_storage_buckets_and_policies.sql` (line 24), `src/lib/supabase/storage.ts` (line 43)
- **Verification Status:** Verified (static inspection)
- **Technical Explanation:** Only `ProductManager`/`SuperAdmin` can upload to `brand-assets`, reducing exploitability, but SVG files can execute embedded JavaScript if opened directly.
- **Recommended Remediation:** Sanitize SVGs on upload or serve with `Content-Disposition: attachment` / restrict to PNG/WebP if SVGs are not strictly required.

### SEC-024 — `public.store_settings` Public Read Policy Uses `USING (true)`
- **Severity:** **Low**
- **Category:** Data Exposure / Least Privilege (OWASP A01)
- **Affected File:** `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` (lines 438–440)
- **Verification Status:** Verified (no secrets currently stored; defaults contain only public Razorpay `keyId` and webhook URL)
- **Recommended Remediation:** Restrict public `SELECT` on `store_settings` to explicitly public keys (`general`, `shipping`, `tax`) or never store secrets in `store_settings`.

### SEC-025 — Existing Unit Test Regex Drift in `payment-order-coordinator.test.mjs`
- **Severity:** **Informational**
- **Category:** Quality Assurance / Regression Testing
- **Affected File:** `supabase/functions/_shared/payment-order-coordinator.test.mjs` (line 191)
- **Verification Status:** Verified (`node --test supabase/functions/_shared/*.test.mjs`: 25/26 passed, 1 failed)
- **Technical Explanation:** Test checks regex `/finErr \|\| !finalizedOrderId/` against `razorpay-webhook/index.ts`, which was refactored to use `paidOrderId` (`finErr || !paidOrderId`).
