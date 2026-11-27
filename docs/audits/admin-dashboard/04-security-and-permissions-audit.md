# 04 — Security and Permissions Audit

> **Audit Document**: 04 of 09  
> **Target**: Staff Authentication, Role-Based Access Control (RBAC), Secret Isolation & Privilege Escalation Defenses  
> **Evaluation Standards**: AGENTS.md Security Standards, GEMINI.md RBAC Rules, OWASP E-Commerce Top 10

---

## 1. Administrative RBAC Architecture Overview

The ATELIER WOMEN administration platform models administrative authorization using a two-tier security model:
1. **Frontend Role & Permission Guarding**: Managed via `StaffAuthContext.tsx` and `<PermissionGuard />` components.
2. **Backend Database Security**: Enforced via PostgreSQL Row Level Security (RLS) policies and security definer functions.

### The 9 Standard Operational Roles Catalog

Defined in `src/features/admin/services/admin-settings-service.ts` (`ALL_ROLES_CATALOG`):

| Role Identifier | Title | Functional Domain | Primary Permissions Granted |
| :--- | :--- | :--- | :--- |
| **`SuperAdmin`** | Managing Director / CTO | Complete System | Unrestricted authority across all 58 system permissions. |
| **`ProductManager`** | Head of Catalog & Merchandising | Catalog & Lookbooks | `PRODUCT_*`, `CATEGORY_*`, `COLLECTION_*`, `MEDIA_UPLOAD` |
| **`InventoryManager`**| Vault Logistics Director | Stock & Warehousing | `INVENTORY_*`, `STOCK_MOVEMENT_*`, `LOW_STOCK_MANAGE` |
| **`OrderManager`** | Fulfillment Lead | Orders & Dispatches | `ORDER_*`, `ORDER_DISPATCH`, `AWB_TRACKING_ENTER`, `QC_INSPECT` |
| **`FinanceManager`** | Chief Financial Controller | Payments & Tax | `PAYMENT_*`, `PAYMENT_REFUND_EXECUTE`, `FINANCE_REPORT_VIEW`, `STORE_SETTINGS_VIEW` |
| **`MarketingManager`**| Growth & Brand Director | Campaigns & Promos | `MARKETING_*`, `COUPON_*`, `BANNER_*`, `ANALYTICS_VIEW` |
| **`ProcurementManager`**| Sourcing & Vendor Lead | Artisans & Purchase | `PROCUREMENT_*`, `VENDOR_*`, `PURCHASE_ORDER_*`, `GOODS_RECEIPT_*` |
| **`CustomerSupport`** | Concierge Operations Lead | Patron Inquiries | `CUSTOMER_VIEW`, `ORDER_VIEW`, `RETURN_VIEW`, `CONCIERGE_NOTE_ADD` |
| **`Analyst`** | Business Intelligence Lead | Reports & Trends | `DASHBOARD_VIEW`, `REPORT_VIEW`, `CUSTOMER_VIEW`, `INVENTORY_VIEW` |

---

## 2. Client-Side vs Server-Side Enforcement Discrepancies

### The Discrepancy: Coarse RLS vs Granular Frontend Taxonomy
- **On the Frontend**:
  The system defines **58 granular permissions** (e.g. `PRODUCT_CREATE`, `PRODUCT_PRICE_EDIT`, `PRODUCT_DELETE`, `ORDER_DISPATCH`, `PAYMENT_REFUND_EXECUTE`). The UI wraps buttons and routes with `<PermissionGuard permission="...">`.
- **In PostgreSQL RLS**:
  Database RLS policies do NOT check specific permissions; they check **coarse role strings**:
  ```sql
  -- Example from 20261118000002_row_level_security.sql:
  CREATE POLICY "products_update_product_manager"
      ON public.products FOR UPDATE
      USING (public.has_role('ProductManager') OR public.is_super_admin())
      WITH CHECK (public.has_role('ProductManager') OR public.is_super_admin());
  ```
- **The Security Risk**:
  If a staff member with role `ProductManager` is stripped of `PRODUCT_PRICE_EDIT` in `staff_roles.permissions` array, the frontend UI will hide the price editing input field. However, because the PostgreSQL RLS policy checks only `public.has_role('ProductManager')`, if the staff member issues a direct Supabase update query, the PostgreSQL engine will **permit the price mutation**. The database does not inspect `staff_roles.permissions` array.

---

## 3. Secret Isolation & Environment Boundary

Conforming to AGENTS.md Rule 7 and GEMINI.md Rule 17:
- **`SUPABASE_SERVICE_ROLE_KEY`**:
  - Isolated exclusively inside `src/lib/supabase/admin.ts`.
  - Guarded with Next.js `import 'server-only';`.
  - Verified: No frontend bundle or client component imports `@/lib/supabase/admin`.
- **`NEXT_PUBLIC_` Scope**:
  - Only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` are exposed to client code.
  - Razorpay Key Secret is NEVER exposed to the browser; only Key ID is provided to the client checkout modal.

---

## 4. Privilege Escalation Defenses

### A. Staff Roles Modification Protection
- **Policy**: `staff_roles_update_super_admin` in `20261118000002_row_level_security.sql`:
  ```sql
  CREATE POLICY "staff_roles_update_super_admin"
      ON public.staff_roles FOR UPDATE
      USING (public.is_super_admin())
      WITH CHECK (public.is_super_admin());
  ```
- **Audit Result: SECURE**. Only a verified `SuperAdmin` can promote a user to `SuperAdmin` or modify permissions in `staff_roles`. Non-super-admin staff cannot elevate their own privileges.

### B. Account Deactivation Vulnerability
- **The Finding**: As documented in Document 03, deactivating an account sets `staff_roles.is_active = FALSE`. Because `public.is_staff()`, `public.has_role()`, and `public.is_super_admin()` omit `AND is_active = TRUE`, an employee who is terminated and deactivated in the admin console can still execute database queries if their session token remains unrevoked.
- **Severity**: **CRITICAL**.

---

## 5. Administrative Audit Trail Audit

- **Audit Logging Functionality**:
  The system attempts to log actions (`PRODUCT_CREATE`, `ORDER_DISPATCH`, `STAFF_ROLE_UPDATE`, `STORE_SETTINGS_UPDATE`) to `public.audit_logs`.
- **Audit Failure**:
  Because `public.audit_logs` lacks an `INSERT` policy in RLS, client-side insertions fail. No logs are saved.
- **Remediation**:
  Must add an `INSERT` policy allowing authenticated staff (`public.is_staff()`) to insert audit log records, or route audit log creation through a trusted server-side Edge Function.
