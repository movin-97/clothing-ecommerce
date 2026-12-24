# Custom Role Database Security Report

**Supabase Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`)  
**Migration:** `20261224000001_custom_staff_roles.sql`  
**Date:** 2026-12-24  

---

## 1. Row Level Security (RLS) on `public.custom_roles`

`ALTER TABLE public.custom_roles ENABLE ROW LEVEL SECURITY;`

| Operation | Role | Policy | Rule |
| :--- | :--- | :--- | :--- |
| `SELECT` | `authenticated` | `custom_roles_select_staff` | `public.is_staff(auth.uid())` |
| `INSERT` | `authenticated` | `custom_roles_insert_super_admin` | `public.is_super_admin(auth.uid())` |
| `UPDATE` | `authenticated` | `custom_roles_update_super_admin` | `USING / WITH CHECK public.is_super_admin(auth.uid())` |
| `DELETE` | `authenticated` | `custom_roles_delete_super_admin` | `public.is_super_admin(auth.uid())` |
| `ALL` | `anon` | *(none — default deny)* | Blocked (`GET /rest/v1/custom_roles` returns `[]`). |

## 2. Database-Layer Constraints

- `custom_roles_name_length_chk`: `char_length(btrim(name)) BETWEEN 2 AND 60`.
- `custom_roles_key_format_chk`: `role_key ~ '^[A-Z][A-Z0-9_]{1,49}$'`.
- `idx_custom_roles_name_ci` & `idx_custom_roles_key_ci`: Case-insensitive unique indexes.
- `custom_roles_reserved_name_chk` & `custom_roles_reserved_key_chk`: Prevent shadowing built-in or legacy role names.
- `custom_roles_no_protected_perms_chk`: Rejects `ROLE_MANAGE` and `STAFF_UPDATE_ROLE` in `permissions[]`.
- `staff_roles.custom_role_id`: Foreign key with `ON DELETE RESTRICT` prevents deleting a role assigned to any staff member.

## 3. `public.has_permission()` Security Invariants

- Preserves `SECURITY DEFINER`, `STABLE`, `SET search_path = public, pg_temp`.
- Preserves anti-enumeration guard: `WHEN auth.role() <> 'service_role' AND user_uid IS DISTINCT FROM auth.uid() THEN FALSE`.
- Resolves custom role permissions live via `LEFT JOIN public.custom_roles cr ON cr.id = sr.custom_role_id`.
- Requires `cr.is_active = TRUE` AND `required_permission NOT IN ('ROLE_MANAGE', 'STAFF_UPDATE_ROLE')`.
- SuperAdmin check (`sr.role = 'SuperAdmin'`) and built-in role checks (`sr.custom_role_id IS NULL`) remain unchanged.

## 4. Runtime Probe Evidence

- Unauthenticated `GET /rest/v1/custom_roles?select=id&limit=1` → `HTTP 200 []` (RLS blocks anonymous access; table exists & PostgREST schema cache reloaded).
- Unauthenticated `POST /functions/v1/invite-staff-member` → `HTTP 401`.
- Exact-origin `OPTIONS /functions/v1/invite-staff-member` → `HTTP 200` with `Access-Control-Allow-Origin: https://elavinfashionhub.elavintechsolution.in`.
