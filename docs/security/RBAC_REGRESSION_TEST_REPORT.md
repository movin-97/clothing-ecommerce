# RBAC Regression Test Report

**Date:** 2026-12-23

## Automated Test Suite Results
- Command: `node --test supabase/functions/_shared/*.test.mjs`
- Result: **80/80 PASS** (`0` failures, `326.48ms`)
- New suite: [strict-rbac.test.mjs](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/_shared/strict-rbac.test.mjs) (**9/9 PASS**):
  1. `src/lib/rbac/admin-permissions.ts` exists and enforces default-deny.
  2. `filterAdminNavigation` guarantees identical expanded & collapsed items and hides empty groups.
  3. `src/proxy.ts` enforces server-side RBAC on every `/admin/*` route with fresh DB lookup.
  4. `AdminShell` layout enforces centralized default-deny route guard for all `/admin/**` pages.
  5. `PermissionGuard` and `AccessDenied` enforce default-deny and avoid redirect loops.
  6. `SettingsSubnav` and Dashboard cockpit filter shortcuts by permission.
  7. `StaffAuthContext` refreshes `staff_roles` on focus, visibilitychange, and route navigation.
  8. `invite-staff-member` Edge Function supports all 9 roles and prevents non-SuperAdmin escalation.
  9. Every `/admin/**/page.tsx` route is explicitly mapped in `ADMIN_ROUTE_PERMISSIONS`.
- Updated stale regex in `security-hardening.test.mjs` (`src/proxy.ts enforces server-side session refresh and /admin + /account guards`) to match the strengthened `isAdminRoute` + `canAccessAdminRoute` implementation.
