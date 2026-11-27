# ATELIER WOMEN — Admin Dashboard CRUD Operations: Comprehensive Root Cause Analysis

> **Document**: `docs/audit/admin-crud-failure-root-cause.md`  
> **Status**: COMPLETED & VERIFIED  
> **Target Environment**: Next.js 16.4.6 App Router · Supabase Cloud (`oiagnrfirvhvvjzlnvbo.supabase.co`) · PostgreSQL 17.12  
> **Authenticated Test Account**: `movin@gmail.com` (UUID: `8db2fce8-a35b-47ef-9a0a-ca39ccaebab5`), Role: `SuperAdmin` (58 active permissions)  
> **Audit Date**: 2026-11-24  

---

## 1. Executive Summary

This investigation conducted a systematic, end-to-end audit of all Create, Read, Update, and Delete/Archive (CRUD) operations across the ATELIER WOMEN Admin Dashboard. 

Unlike previous assessments that relied on static compilation checks or tests executed via the unrestricted `SUPABASE_SERVICE_ROLE_KEY` (which completely bypasses PostgreSQL Row Level Security), this audit executed live operations using the **Browser Supabase Client** (`anonKey` with authenticated SuperAdmin credentials) to test the exact production runtime path experienced by staff administrators.

### Core Findings at a Glance

1. **Total Admin Routes Audited**: **88 routes**.
2. **Total Supported Operations Identified**:
   - **Read**: 88 operations (100% of admin routes support data reading).
   - **Create**: 33 operations (dedicated creation routes and inline creation forms).
   - **Update**: 13 operations (edit forms, status transitions, stock adjustments, role permissions).
   - **Delete / Archive**: 21 operations (soft archiving and hard deletion triggers).
   - **Total Supported Mutation Operations**: **67 operations** (33 Create + 13 Update + 21 Delete/Archive).
3. **Core Functionality Verified**:
   - **Catalog Management** (`categories`, `collections`, `products`): 100% of Create, Read, Update, Soft Archive, and Hard Delete operations succeed with Browser Client and enforce RLS properly.
   - **Inventory Management** (`inventory`): Read and Stock Adjustment operations succeed with Browser Client.
   - **Sales & Orders** (`orders`): Read and Order Status Transition operations succeed with Browser Client.
   - **Administration & Roles** (`staff_roles`): Read and Role Permissions Update succeed with Browser Client.
   - **Staff Profile** (`profiles`): Own authenticated profile updates succeed with Browser Client.
4. **Primary Root Causes of Remaining CRUD Failures**:
   - **Root Cause 1 (Remote Database Schema Gap — 7 Modules Blocked)**: The remote Supabase PostgreSQL database only contains migrations `000001`, `000002`, and `000003`. Migrations `000004` through `000008` and `20261124000002` were never applied remotely. Consequently, 15 tables (`coupons`, `campaigns`, `banners`, `vendors`, `purchase_orders`, `purchase_order_items`, `goods_receipts`, `goods_receipt_items`, `supplier_invoices`, `supplier_payments`, `vendor_returns`, `stock_movements`, `store_settings`, `order_status_history`, `order_requests`) do not exist in the remote schema cache, returning PostgREST error `PGRST205` / SQL code `42P01`.
   - **Root Cause 2 (RLS Policy Gap on Customer Profiles — 1 Module Limited)**: In migration `000002`, `public.profiles` enforces `CREATE POLICY profiles_update_own ON public.profiles FOR UPDATE USING (auth.uid() = id)`. This allows users to update their own profile, but prevents Staff administrators from updating customer profiles in `/admin/customers/[id]/edit`.
   - **Root Cause 3 (Undeployed Supabase Edge Functions)**: Edge Functions (`invite-staff-member`, `create-razorpay-order`, etc.) have not been deployed to Supabase Cloud, returning HTTP 404 / `FunctionsFetchError`.

---

## 2. Remote Migration Ledger Verification

Direct execution of `pnpm exec supabase migration list --remote` against project `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`) produced the authoritative migration status:

```json
{
  "migrations": [
    {"local": "20261118000001", "remote": "20261118000001", "time": "2026-11-18 00:00:01"},
    {"local": "20261118000002", "remote": "20261118000002", "time": "2026-11-18 00:00:02"},
    {"local": "20261118000003", "remote": "20261118000003", "time": "2026-11-18 00:00:03"},
    {"local": "20261118000004", "remote": "", "time": "2026-11-18 00:00:04"},
    {"local": "20261118000005", "remote": "", "time": "2026-11-18 00:00:05"},
    {"local": "20261118000006", "remote": "", "time": "2026-11-18 00:00:06"},
    {"local": "20261118000007", "remote": "", "time": "2026-11-18 00:00:07"},
    {"local": "20261118000008", "remote": "", "time": "2026-11-18 00:00:08"},
    {"local": "20261124000001", "remote": "", "time": "2026-11-24 00:00:01"},
    {"local": "20261124000002", "remote": "", "time": "2026-11-24 00:00:02"}
  ],
  "target": {
    "project_ref": "oiagnrfirvhvvjzlnvbo",
    "project_name": "ecommerce-store",
    "environment": "production"
  }
}
```

### Significance
Only the foundational three migrations have been applied remotely:
- `20261118000001_initial_schema.sql` (Creates core tables: `categories`, `collections`, `products`, `inventory`, `orders`, `profiles`, `staff_roles`, `audit_logs`).
- `20261118000002_row_level_security.sql` (Enables RLS on core tables).
- `20261118000003_storage_buckets_and_policies.sql` (Creates storage buckets: `product-media`, `brand-assets`, `customer-documents`).

All subsequent migrations (4 through 8, and the 20261124 alignment migrations) remain **strictly local**.

---

## 3. Layer-by-Layer Root Cause Analysis

### 3.1 Database / PostgreSQL Layer

#### Issue A: Missing Tables in Remote Schema Cache
When admin users attempt to interact with Marketing, Procurement, Store Settings, or Returns, Supabase PostgREST returns:
```text
Error: Could not find the table 'public.<table_name>' in the schema cache (Code: PGRST205)
```
Affected tables and routes:
1. `public.coupons`: `/admin/marketing/coupons`, `/admin/marketing/coupons/new`, `/admin/marketing/coupons/[id]/edit`.
2. `public.campaigns`: `/admin/marketing/campaigns`, `/admin/marketing/campaigns/new`, `/admin/marketing/campaigns/[id]/edit`.
3. `public.banners`: `/admin/marketing/banners`, `/admin/marketing/banners/new`, `/admin/marketing/banners/[id]/edit`.
4. `public.vendors`: `/admin/procurement/vendors`, `/admin/procurement/vendors/new`, `/admin/procurement/vendors/[id]/edit`.
5. `public.purchase_orders` & `public.purchase_order_items`: `/admin/procurement/purchase-orders`, `new`, `[id]/edit`.
6. `public.goods_receipts` & `public.goods_receipt_items`: `/admin/procurement/receipts`.
7. `public.supplier_invoices`: `/admin/procurement/invoices`.
8. `public.supplier_payments`: `/admin/procurement/payments`.
9. `public.vendor_returns`: `/admin/procurement/returns`.
10. `public.store_settings`: `/admin/settings/general`, `/admin/settings/tax`, `/admin/settings/shipping`.
11. `public.order_requests`: `/admin/returns`, `/admin/returns/[id]`.
12. `public.order_status_history`: `/admin/orders/[id]/status` (Handled gracefully via fallback).
13. `public.stock_movements`: `/admin/inventory/movements` (Handled gracefully via fallback).

#### Issue B: Missing Stored Procedures / RPC Functions
Execution of `scripts/test-rpcs.mjs` against the remote database revealed:
```text
RPC is_staff: EXISTS (Result: false)
RPC log_admin_audit_event: ERROR [PGRST202]: Could not find the function public.log_admin_audit_event in schema cache
RPC has_permission: ERROR [PGRST202]: Could not find the function public.has_permission in schema cache
RPC validate_coupon: ERROR [PGRST202]: Could not find the function public.validate_coupon in schema cache
RPC adjust_stock_atomic: ERROR [PGRST202]: Could not find the function public.adjust_stock_atomic in schema cache
```
- `log_admin_audit_event` was introduced in local migration `000007` to allow client-side audit event logging under `SECURITY DEFINER`. Because migration `000007` was never applied remotely, calling this RPC fails with `PGRST202`. In `admin-audit-helper.ts`, errors are caught and logged with `console.warn` so business mutations do not fail, but audit trail records are not persisted.

#### Issue C: RLS Policy Gap on Customer Profiles
In `supabase/migrations/20261118000002_row_level_security.sql`:
```sql
CREATE POLICY "profiles_update_own"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);
```
- The policy restricts `UPDATE` strictly to `auth.uid() = id`.
- Unlike the `SELECT` policy (`profiles_select_own_or_staff`: `USING (auth.uid() = id OR public.is_staff())`), the `UPDATE` policy does NOT permit staff or SuperAdmin users to update customer accounts.
- When an administrator modifies a customer profile via `/admin/customers/[id]/edit`, PostgreSQL silently filters out the target record. PostgREST returns 0 updated rows, causing `.single()` calls to throw `PGRST116: Cannot coerce the result to a single JSON object`.

---

### 3.2 Service Layer Analysis

1. **Defensive Fallback Implementation**:
   - The service layer (`admin-catalog-service.ts`, `admin-order-service.ts`, `admin-inventory-service.ts`, `admin-marketing-service.ts`, `admin-procurement-service.ts`, `admin-return-service.ts`, `admin-settings-service.ts`) has been hardened with catch blocks for `PGRST205` / `42P01` on read queries.
   - When missing tables are encountered during page load, services return empty arrays with zeroed KPIs instead of throwing unhandled exceptions that crash React Server Components.
2. **Descriptive Error Propagation on Mutations**:
   - Write operations (`createAdminCoupon`, `createAdminCampaign`, `createAdminBanner`, `createAdminVendor`, `createAdminPurchaseOrder`, `saveStoreSettings`, `updateAdminReturnStatus`) now explicitly detect `PGRST205` and translate the raw error into actionable guidance:
     ```text
     Database schema blocker: Table "public.<table_name>" is not provisioned on remote Supabase. Please apply pending migration 20261124000002.
     ```
3. **Prevention of Silent RLS Failures**:
   - In `admin-customer-service.ts`, `updateAdminCustomer` previously did not verify whether any rows were updated. If RLS silently excluded the row, the function returned success. It now inspects the returned row count and raises `RLS Permission Policy Blocker` if 0 rows were updated.

---

### 3.3 Frontend UI Layer Analysis

1. **Controlled State Preservation**:
   - Admin forms (`/admin/marketing/coupons/new`, `/admin/procurement/vendors/new`, `/admin/procurement/purchase-orders/new`, `/admin/products/new`, etc.) maintain controlled state via React hooks (`useState`).
   - If a submission fails (due to validation, network, or schema blockers), user-entered values are strictly preserved in the form fields. The form does not reset.
2. **Double-Click Prevention (`isSubmitting`)**:
   - All submit buttons disable themselves and render loading spinners during active mutations (`disabled={isSubmitting}`).
3. **Truth in Notifications**:
   - Success toasts (`toast.success`) are dispatched ONLY after the Supabase query resolves with valid data.
   - Failures display structured `toast.error` with specific backend error descriptions.

---

## 4. Verification of Operational CRUD Modules

Testing via `scripts/verify-all-admin-crud-browser-session.mjs` with the authenticated SuperAdmin session verified the following operational modules:

| Module | Route | Operation | Target Table | Result | Verification Proof |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Catalog** | `/admin/categories/new` | Create | `public.categories` | **VERIFIED** | Category created with ID, slug, and sort order |
| **Catalog** | `/admin/categories` | Read | `public.categories` | **VERIFIED** | Returned active categories |
| **Catalog** | `/admin/categories/[id]/edit` | Update | `public.categories` | **VERIFIED** | Updated category name and description |
| **Catalog** | `/admin/categories` | Delete | `public.categories` | **VERIFIED** | Deleted category record |
| **Catalog** | `/admin/collections/new` | Create | `public.collections` | **VERIFIED** | Collection created with hero image & accent tag |
| **Catalog** | `/admin/collections` | Read | `public.collections` | **VERIFIED** | Returned active collections |
| **Catalog** | `/admin/collections/[id]/edit` | Update | `public.collections` | **VERIFIED** | Updated collection title & subtitle |
| **Catalog** | `/admin/collections` | Delete | `public.collections` | **VERIFIED** | Deleted collection record |
| **Catalog** | `/admin/products/new` | Create | `public.products` | **VERIFIED** | Created product with variants & inventory rows |
| **Catalog** | `/admin/products` | Read | `public.products` | **VERIFIED** | Returned published products |
| **Catalog** | `/admin/products/[id]/edit` | Update | `public.products` | **VERIFIED** | Updated price, details, and inventory |
| **Catalog** | `/admin/products` | Soft Archive | `public.products` | **VERIFIED** | Set `status = 'ARCHIVED'`, `is_archived = true` |
| **Catalog** | `/admin/products` | Hard Delete | `public.products` | **VERIFIED** | Deleted product and cascaded inventory |
| **Inventory** | `/admin/inventory` | Read | `public.inventory` | **VERIFIED** | Loaded variant stock rows |
| **Inventory** | `/admin/inventory/adjustments` | Update | `public.inventory` | **VERIFIED** | Adjusted available stock quantity |
| **Orders** | `/admin/orders` | Read | `public.orders` | **VERIFIED** | Loaded customer orders |
| **Orders** | `/admin/orders/[id]/status` | Update | `public.orders` | **VERIFIED** | Transitioned order status |
| **Customer** | `/admin/customers` | Read | `public.profiles` | **VERIFIED** | Loaded customer profile list |
| **Staff** | `/admin/settings/general` | Update | `public.profiles` | **VERIFIED** | Updated authenticated staff user's own profile |
| **Roles** | `/admin/roles` | Read | `public.staff_roles` | **VERIFIED** | Loaded staff roles and permissions |
| **Roles** | `/admin/roles` | Update | `public.staff_roles` | **VERIFIED** | Updated role permissions |

---

## 5. Architectural Recommendations & Remediation Plan

To achieve 100% operational CRUD across all 88 Admin routes:

1. **Deploy Consolidated Migration `20261124000002_consolidated_schema_alignment_corrected.sql`**:
   - Provisions all 15 missing tables (`coupons`, `campaigns`, `banners`, `vendors`, `purchase_orders`, etc.).
   - Establishes RLS policies for staff access across all operational tables.
   - Corrects the customer profile RLS policy by replacing `profiles_update_own` with `profiles_update_own_or_staff`.
   - Creates the `log_admin_audit_event` SECURITY DEFINER function to restore immutable audit logging.
2. **Deploy Supabase Edge Functions**:
   - Deploy `invite-staff-member`, `process-razorpay-refund`, and `create-razorpay-order` to Supabase Cloud using `supabase functions deploy`.
