# Promotion Bar, Transparent Logo & Custom RBAC — Backend Deployment Report

**Supabase Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`, `production`)  
**Date:** 2026-12-24  
**Frontend Deployment:** Strictly manual by user (Netlify was NOT deployed by the agent).

---

## 1. Backend Resources Deployed

| Type | Resource | Status |
| :--- | :--- | :--- |
| Database Migration | `20261224000001_custom_staff_roles.sql` | **Applied** (`supabase db push --remote --yes`) |
| Edge Function | `invite-staff-member` (with `_shared/cors.ts`) | **Deployed & ACTIVE** (`supabase functions deploy invite-staff-member --remote --yes`) |
| Secrets | Existing (`ALLOWED_ORIGIN`, `GUEST_OTP_SECRET`, `RESEND_API_KEY`, `RAZORPAY_*`, etc.) | Unchanged (no secrets modified or printed) |

## 2. Live Verification Probes

| Check | Result |
| :--- | :--- |
| `OPTIONS /functions/v1/invite-staff-member` (exact Origin) | `HTTP 200` (`Access-Control-Allow-Origin: https://elavinfashionhub.elavintechsolution.in`) |
| `POST /functions/v1/invite-staff-member` (unauthenticated) | `HTTP 401` |
| `GET /rest/v1/custom_roles?select=id&limit=1` (anon) | `HTTP 200 []` (table present, RLS default-deny active) |

## 3. Code Quality Gates

| Gate | Result |
| :--- | :--- |
| `node --test supabase/functions/_shared/*.test.mjs` | **105/105 PASS** |
| `pnpm run typecheck` | **Exit 0 (0 errors)** |
| `pnpm run lint` | **Exit 0 (0 errors, 0 warnings)** |
| `pnpm audit --audit-level=low` | **0 vulnerabilities** |
| `pnpm run build` | **Exit 0 (109/109 routes compiled)** |

## 4. Manual Frontend Deployment Checklist (Netlify)

Deploy the updated Next.js frontend to `https://elavinfashionhub.elavintechsolution.in` containing:
- `src/lib/storefront/promo-bar.ts`
- `src/features/store-settings/{types.ts,server.ts,BusinessSettingsContext.tsx}`
- `src/components/storefront/layout/{AnnouncementBar.tsx,Footer.tsx}`
- `src/lib/rbac/admin-permissions.ts`
- `src/proxy.ts`
- `src/features/admin/{context/StaffAuthContext.tsx,services/admin-settings-service.ts}`
- `src/app/admin/settings/general/page.tsx`
- `src/app/admin/roles/page.tsx`
- `src/app/admin/staff/{page.tsx,new/page.tsx,[staffId]/edit/page.tsx}`
