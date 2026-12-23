# RBAC Database & Edge Function Audit

**Date:** 2026-12-23
**Supabase Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`, `production`)

## 1. Database RLS & Helper Verification
- `public.staff_roles` has `ENABLE ROW LEVEL SECURITY;` with:
  - `staff_roles_select`: `user_id = auth.uid() OR public.is_super_admin()`
  - `staff_roles_insert_super_admin`: `public.is_super_admin()`
  - `staff_roles_update_super_admin`: `public.is_super_admin()`
  - `staff_roles_delete_super_admin`: `public.is_super_admin()`
- Migration `20261222000004_fix_rbac_helpers_rls_anon.sql` ensures `is_staff`, `has_role`, `is_super_admin`, and `has_permission` return `FALSE` immediately when `auth.role() <> 'service_role'` and `user_uid IS DISTINCT FROM auth.uid()`, blocking arbitrary-UUID enumeration while keeping public RLS policies working cleanly.
- No new SQL migration was required; zero existing customer/staff/permission rows were altered.

## 2. Edge Function Audit & Deployment
- **`invite-staff-member`**:
  - Enforces Bearer JWT auth + active `staff_roles` check (`isSuperAdmin || STAFF_INVITE`).
  - Blocks non-`SuperAdmin` callers from assigning `SuperAdmin` role, supplying custom permissions, or modifying existing `SuperAdmin` accounts.
  - **Fix applied:** Added missing `ProcurementManager` and `Analyst` roles to `validRoles` and `DEFAULT_ROLE_PERMISSIONS`.
  - **Deployment status:** Deployed and `ACTIVE` on `oiagnrfirvhvvjzlnvbo` (using `--use-api --yes --remote`).
- **`process-razorpay-refund`**: Verifies active staff with `SuperAdmin`/`Admin` or `PAYMENT_REFUND_EXECUTE`.
- **`download-invoice-pdf`**: Verifies strict customer ownership OR active staff with allowed role/permission (`ORDER_VIEW`, `PAYMENT_VIEW`, `FINANCE_REPORT_VIEW`).
- **`sync-razorpay-payment`**: Verifies customer order ownership.
- **`create-razorpay-order`**: Enforces Maintenance Mode `503` guard; customer/anonymous guest checkout preserved.
