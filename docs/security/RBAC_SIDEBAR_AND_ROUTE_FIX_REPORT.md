# RBAC Sidebar & Route Protection Fix Report

**Date:** 2026-12-23

## Changes Implemented

1. **Centralized Default-Deny RBAC Resolver ([admin-permissions.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/lib/rbac/admin-permissions.ts))**
   - Single pure, framework-agnostic authorization engine defining `KNOWN_PERMISSIONS`, `ADMIN_ROUTE_PERMISSIONS`, `hasStrictPermission()`, `hasAnyStrictPermission()`, `canAccessAdminRoute()`, `filterAdminNavigation()`, and `getFirstPermittedAdminRoute()`.
   - Unknown/missing/inactive permissions always evaluate to `false`.
   - Unclassified `/admin/**` routes are denied by default (`unclassified: true`).

2. **Single Permission-Filtered Sidebar Tree ([AdminSidebar.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/components/admin/AdminSidebar.tsx))**
   - Computes `visibleNavigation = filterAdminNavigation(ADMIN_NAVIGATION, staffIdentity)` **once** before branching on `isCollapsed`.
   - Desktop expanded sidebar, desktop collapsed icon rail, tablet, and mobile drawer render strictly from `visibleNavigation` with identical item sets, tooltips, and active-state resolution.
   - Empty groups are completely omitted; brand monogram links to `firstPermittedRoute` (never a denied `/admin` redirect).

3. **Server-Side Direct Route Enforcement ([proxy.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/proxy.ts))**
   - Queries `public.staff_roles` (`role, permissions, is_active`) fresh on every `/admin/*` request (no stale caching; `Cache-Control: private, no-store, max-age=0`).
   - Redirects unauthorized staff to `/admin/access-denied?from=...&required=...` (`307`, `no-store`) with zero redirect loops.
   - Preserves global Maintenance Mode enforcement and public/anonymous storefront flows.

4. **Client Route-Aware Shell & Controlled Denied Page ([layout.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/admin/layout.tsx), [access-denied/page.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/admin/access-denied/page.tsx))**
   - `AdminShell` enforces `canAccessRoute(normalizedPath)` across all `/admin/**` pages.
   - `PermissionGuard` is now strict default-deny (`anyPermissions` added; missing requirement denies non-`SuperAdmin`).
   - `AccessDenied` routes users to `firstPermittedRoute` or Sign Out (never loops back to a forbidden route).

5. **Live Permission Revocation Refresh ([StaffAuthContext.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/context/StaffAuthContext.tsx))**
   - Re-fetches `staff_roles` on tab `focus`, `visibilitychange`, and every route change (`pathname`).

6. **Dashboard Cockpit, Settings Subnav & Staff Management UI**
   - [src/app/admin/page.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/admin/page.tsx): Wrapped in `<PermissionGuard permission="DASHBOARD_VIEW">`; KPI links, operational panels, and Quick Action Dock buttons are individually permission-gated.
   - [SettingsSubnav.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/components/SettingsSubnav.tsx): Every tab is filtered by `hasStrictPermission`.
   - [src/app/admin/staff/page.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/admin/staff/page.tsx): Action buttons gated by `STAFF_UPDATE_ROLE` / `STAFF_MANAGE`, non-SuperAdmin cannot assign `SuperAdmin`, granular permission checkboxes added for `SuperAdmin` with toast feedback and immediate profile refresh.
