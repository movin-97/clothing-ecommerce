# RBAC Root Cause Audit — Elavin Fashion Hub

**Date:** 2026-12-23
**Scope:** Admin Sidebar (Expanded & Collapsed), Direct Routes, Client Guards, Server Proxy, Staff Management, Supabase Edge Functions & RLS
**Severity:** CRITICAL (Privilege Escalation / Unauthorized Module Access)

## 1. Executive Summary
A comprehensive audit of the Admin Console RBAC architecture identified multiple defense-in-depth gaps across sidebar filtering, direct route protection, default-deny guards, dashboard shortcuts, settings tabs, and stale permission caching.

## 2. Exact Root Causes Identified

1. **Duplicate / Non-Canonical Sidebar Filtering & Fail-Open Default (`src/components/admin/AdminSidebar.tsx`, `src/config/admin-navigation.ts`)**
   - `AdminSidebar.tsx` duplicated permission filtering in both `allNavItems` and the JSX render loop instead of deriving Expanded, Collapsed, Tablet, and Mobile layouts from a single pre-filtered `visibleNavigation` tree.
   - Items without a declared `permission` defaulted to visible (`if (!item.permission) return true` — fail-open).
   - Several parent groups in `admin-navigation.ts` enforced a broad `group.permission` that did not match all child permissions (e.g., `catalog` required `PRODUCT_VIEW` even for `CATEGORY_MANAGE` / `COLLECTION_MANAGE` / `REVIEW_VIEW`; `administration` required `STORE_SETTINGS_VIEW` even for `STAFF_VIEW` / `ROLE_MANAGE` / `AUDIT_LOG_VIEW`; `marketing` required `MARKETING_MANAGE` even for `COUPON_VIEW` / `CMS_EDIT`).

2. **Server-Side Direct Route Bypass (`src/proxy.ts`)**
   - `src/proxy.ts` only checked whether the authenticated user had an active row in `public.staff_roles` (`is_active = true`). It did **not** verify `role` or `permissions` against the requested `/admin/**` path.
   - Any active staff member could manually paste unauthorized URLs (e.g., `/admin/staff`, `/admin/roles`, `/admin/settings/general`, `/admin/payments`, `/admin/reports/finance`) and bypass module authorization at the server boundary.

3. **66 Unprotected Admin Pages & Fail-Open `PermissionGuard`**
   - Out of 92 discovered `src/app/admin/**/page.tsx` routes, only 25 had explicit `<PermissionGuard>` wrappers.
   - `PermissionGuard.tsx` returned `{children}` when neither `permission` nor `roles` was passed (fail-open).
   - `src/app/admin/layout.tsx` (`AdminShell`) checked only `isStaff`, not per-route permissions.

4. **Dashboard Cockpit & Subnav Shortcut Leaks**
   - `src/app/admin/page.tsx` had no `PermissionGuard` and exposed pipeline cards, recent orders, low stock items, and Quick Action buttons (`/admin/products/new`, `/admin/inventory`, `/admin/procurement/purchase-orders/new`, `/admin/coupons/new`, `/admin/reports/sales`) to all staff.
   - `src/features/admin/components/SettingsSubnav.tsx` rendered all 6 administration tabs unconditionally.

5. **Stale Client-Side Permission State**
   - `StaffAuthContext.tsx` fetched `staff_roles` only on mount/auth change, without re-checking on route navigation, window focus, or tab visibility change.

6. **Incomplete Role Support in `invite-staff-member` Edge Function & Staff Editor**
   - `supabase/functions/invite-staff-member/index.ts` omitted `ProcurementManager` and `Analyst` from `validRoles` and `DEFAULT_ROLE_PERMISSIONS`.
   - `src/app/admin/staff/page.tsx` showed Edit Role / Deactivate buttons even to read-only `STAFF_VIEW` users, and lacked granular per-permission checkboxes for `SuperAdmin`.
