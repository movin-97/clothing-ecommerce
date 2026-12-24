# Dynamic Custom Staff Roles — Implementation Report

**Project:** Elavin Fashion Hub (`oiagnrfirvhvvjzlnvbo`)  
**Date:** 2026-12-24  

---

## 1. Architecture Summary

Dynamic Custom Staff Roles extend the existing `public.staff_roles` RBAC model in a strictly backward-compatible way:

- **All 9 built-in system roles and `SuperAdmin` remain untouched.**
- A new `public.custom_roles` table stores reusable, named permission profiles.
- `public.staff_roles` gains a nullable `custom_role_id UUID REFERENCES public.custom_roles(id) ON DELETE RESTRICT`.
- When assigning a custom role, `staff_roles.role` is set to `'Staff'` (already permitted by `staff_roles_role_check`), `custom_role_id` references `public.custom_roles.id`, and `staff_roles.permissions` holds a synced snapshot.
- At runtime, **both PostgreSQL (`public.has_permission()`) and Next.js (`src/proxy.ts` + `StaffAuthContext.tsx`) resolve effective permissions live from `public.custom_roles`** whenever `custom_role_id IS NOT NULL`.
- If a custom role is deactivated (`is_active = false`), assigned staff immediately resolve to `[]` (strict default-deny).

## 2. Files Changed

| Layer | File | Purpose |
| :--- | :--- | :--- |
| **Database** | `supabase/migrations/20261224000001_custom_staff_roles.sql` | Creates `public.custom_roles`, RLS policies, reserved-name & protected-permission CHECK constraints, `staff_roles.custom_role_id` FK (`ON DELETE RESTRICT`), updated `public.has_permission()`. |
| **Shared RBAC** | `src/lib/rbac/admin-permissions.ts` | Adds `PROTECTED_CUSTOM_ROLE_PERMISSIONS`, `RESERVED_SYSTEM_ROLE_NAMES`, `normalizeCustomRoleKey`, `sanitizeCustomRolePermissions`, and `resolveEffectivePermissions`. |
| **Server Proxy** | `src/proxy.ts` | Joins `custom_roles` on fresh `staff_roles` lookup and evaluates routes via `resolveEffectivePermissions`. |
| **Client Context** | `src/features/admin/context/StaffAuthContext.tsx` | Joins `custom_roles` and exposes `customRoleId` / `customRoleName` with live revocation refresh on focus/visibility/route change. |
| **Edge Function** | `supabase/functions/invite-staff-member/index.ts` | Accepts optional `customRoleId` (SuperAdmin only), validates active custom role, strips protected permissions, writes audit log. |
| **Admin Service** | `src/features/admin/services/admin-settings-service.ts` | Adds `fetchCustomRoles`, `createCustomRole`, `updateCustomRole`, `deleteCustomRole`, and custom-role support in `fetchStaffAccounts` & `updateStaffRoleAndPermissions`. |
| **Admin UI** | `src/app/admin/roles/page.tsx` | Adds **Custom Staff Roles** manager (Create/Edit/Activate/Deactivate/Safe Delete, module-grouped permission checkboxes, search, Select All/Clear per module, Protected badges). |
| **Admin UI** | `src/app/admin/staff/page.tsx` | Shows custom role badge, filters by `CUSTOM:<id>`, supports assigning custom roles (SuperAdmin only). |
| **Admin UI** | `src/app/admin/staff/new/page.tsx` | Includes active custom roles in invite selector for SuperAdmin. |
| **Admin UI** | `src/app/admin/staff/[staffId]/edit/page.tsx` | Includes custom roles in edit selector for SuperAdmin. |

## 3. Existing Staff Accounts

Zero existing `public.staff_roles` rows were modified, promoted, or deleted.
