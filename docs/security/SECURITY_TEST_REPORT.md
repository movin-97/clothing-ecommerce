# Security Test Report — Elavin Fashion Hub / ATELIER Women

**Updated:** 2026-12-22  
**Companion Reports:** [SECURITY_AUDIT_REPORT.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/SECURITY_AUDIT_REPORT.md) | [SECURITY_REMEDIATION_REPORT.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/SECURITY_REMEDIATION_REPORT.md) | [SECURITY_HARDENING_CHECKLIST.md](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/SECURITY_HARDENING_CHECKLIST.md)

---

## 1. Static Verification Results

| Check | Command | Exit Code | Result |
| :--- | :--- | :---: | :--- |
| **TypeScript Type Check** | `pnpm run typecheck` | `0` | **PASSED** (0 errors, incl. Zod `4.6.7` & `src/proxy.ts`) |
| **ESLint** | `pnpm run lint` | `0` | **PASSED** (0 errors, 0 warnings, incl. `minimatch@11`) |
| **Next.js Production Build** | `pnpm run build` | `0` | **PASSED** (105/105 static pages + `ƒ Proxy (Middleware)`) |
| **Dependency Security Audit** | `pnpm audit --json` | `0` | **PASSED** — **0 vulnerabilities** (`info: 0, low: 0, moderate: 0, high: 0, critical: 0` across 460 dependencies; down from 6 advisories) |
| **All Edge Function & Security Unit Tests** | `node --test supabase/functions/_shared/*.test.mjs` | `0` | **39 / 39 PASSED** (0 failed; `SEC-025` fixed) |

---

## 2. Runtime Verification Results (Local Built Server)

Started `next start -p 3100 -H 127.0.0.1` and probed routes with `fetch(..., { redirect: 'manual' })`:

| Route | HTTP Status | Key Verified Headers / Behavior |
| :--- | :---: | :--- |
| `/` | `200` | `x-content-type-options: nosniff`, `x-frame-options: DENY`, `referrer-policy: strict-origin-when-cross-origin`, `permissions-policy: camera=(), microphone=(), geolocation=()`, `strict-transport-security: max-age=63072000; includeSubDomains; preload` |
| `/login` | `200` | `referrer-policy: no-referrer`, `cache-control: private, no-cache, no-store, must-revalidate, max-age=0`, `x-robots-tag: noindex, nofollow` + all baseline headers |
| `/admin` | **`307`** | Server-side redirect via `src/proxy.ts` to `/admin/login` + `x-robots-tag: noindex, nofollow` + all baseline headers |
| `/admin/login` | `200` | `referrer-policy: no-referrer`, `x-robots-tag: noindex, nofollow` + all baseline headers *(note: `cache-control` is `private, no-cache, must-revalidate` because `/admin/:path*` overrides `/admin/login`)* |
| `/account` | **`307`** | Server-side redirect via `src/proxy.ts` to `/login?returnUrl=%2Faccount` + `x-robots-tag: noindex, nofollow` + all baseline headers |

---

## 3. Not Executed / Environment Limitations (Truth in Testing)

- **Phase 3 (Live Local PostgreSQL RLS & RPC Matrix):** Not executed because the **Docker daemon is not running** (`open //./pipe/docker_engine: The system cannot find the file specified`), so local Supabase cannot be started in this environment.
- **Phase 4 (Live Edge Function & Razorpay Test Mode Invocations):** Not executed because local Supabase/Docker is offline and no staging Edge Function endpoints were provided.
- **Phase 5 (Interactive Authenticated Browser E2E Walkthrough):** Not executed against live auth/payment state; only unauthenticated runtime HTTP route/header/redirect verification was completed locally.
- **Production Subdomain Checks:** Not executed because no hosted subdomain URL was provided (`[INSERT YOUR SUBDOMAIN URL]`).

*(Do not interpret local static checks, `0` audit advisories, or unauthenticated header probes as proof that production has zero vulnerabilities.)*
