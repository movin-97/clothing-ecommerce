# 03 — Database & Supabase Architecture Audit

> **Audit Document**: 03 of 09  
> **Target**: Supabase PostgreSQL 15+, Migrations 000001–000006, RLS Security Matrix, Storage Buckets & Realtime  
> **Evaluation Standards**: Clean Relational Design, AGENTS.md Database Standards, Default-Deny RLS, Storage Isolation

---

## 1. Relational Database Schema Overview

The ATELIER WOMEN database is defined across 6 sequential SQL migrations under `supabase/migrations/`:
- `20261118000001_initial_schema.sql`: Core e-commerce tables, helper functions, and triggers.
- `20261118000002_row_level_security.sql`: Comprehensive RLS security policies for core tables.
- `20261118000003_storage_buckets_and_policies.sql`: Storage buckets and bucket-level security.
- `20261118000004_order_tracking_and_customer_requests.sql`: Courier tracking, milestones timeline, customer requests.
- `20261118000005_category_gst_rates.sql`: Apparel GST statutory tax rate columns on categories.
- `20261118000006_admin_dashboard_foundation.sql`: Procurement, stock movements, marketing, and store settings tables.

### Master Table Inventory

| Table Name | Migration | Primary Key | Foreign Keys | RLS Enabled? | Realtime Active? |
| :--- | :---: | :--- | :--- | :---: | :---: |
| `public.profiles` | 01 | `id` (UUID) | `auth.users(id)` | Yes | No |
| `public.user_addresses` | 01 | `id` (UUID) | `profiles(id)` | Yes | No |
| `public.staff_roles` | 01, 06 | `id` (UUID) | `auth.users(id)` | Yes | No |
| `public.categories` | 01, 05 | `id` (UUID) | Self-referential `parent_id` | Yes | No |
| `public.collections` | 01 | `id` (UUID) | None | Yes | No |
| `public.products` | 01 | `id` (UUID) | `categories(slug)`, `collections(slug)` | Yes | No |
| `public.inventory` | 01 | `(sku, size)` | `products(id)` | Yes | No |
| `public.carts` | 01 | `id` (UUID) | `auth.users(id)` | Yes | No |
| `public.cart_items` | 01 | `id` (UUID) | `carts(id)`, `products(id)` | Yes | No |
| `public.orders` | 01, 04 | `id` (UUID) | `profiles(id)` | Yes | **Yes** |
| `public.order_status_history`| 04 | `id` (UUID) | `orders(id)`, `auth.users(id)` | Yes | **Yes** |
| `public.order_requests` | 04 | `id` (UUID) | `orders(id)`, `auth.users(id)` | Yes | **Yes** |
| `public.vendors` | 06 | `id` (UUID) | None | Yes | No |
| `public.purchase_orders` | 06 | `id` (UUID) | `vendors(id)`, `auth.users(id)` | Yes | No |
| `public.purchase_order_items`| 06 | `id` (UUID) | `purchase_orders(id)`, `products(id)` | Yes | No |
| `public.goods_receipts` | 06 | `id` (UUID) | `purchase_orders(id)`, `vendors(id)` | Yes | No |
| `public.goods_receipt_items` | 06 | `id` (UUID) | `goods_receipts(id)`, `po_items(id)` | Yes | No |
| `public.supplier_invoices` | 06 | `id` (UUID) | `vendors(id)`, `purchase_orders(id)` | Yes | No |
| `public.supplier_payments` | 06 | `id` (UUID) | `vendors(id)`, `supplier_invoices(id)`| Yes | No |
| `public.vendor_returns` | 06 | `id` (UUID) | `vendors(id)`, `goods_receipts(id)` | Yes | No |
| `public.stock_movements` | 06 | `id` (UUID) | `products(id)`, `auth.users(id)` | Yes | No |
| `public.coupons` | 06 | `id` (UUID) | None | Yes | No |
| `public.campaigns` | 06 | `id` (UUID) | None | Yes | No |
| `public.banners` | 06 | `id` (UUID) | None | Yes | No |
| `public.store_settings` | 06 | `key` (TEXT) | `auth.users(id)` | Yes | No |
| `public.audit_logs` | 01 | `id` (UUID) | `auth.users(id)` | Yes | No |
| `public.payment_events` | 01 | `id` (TEXT) | None (Webhook idempotency) | Yes | No |

---

## 2. Row Level Security (RLS) Policy Audit & Vulnerability Analysis

### 🚨 Critical Vulnerability 1: Missing INSERT Policy on `public.audit_logs`
- **Location**: `supabase/migrations/20261118000002_row_level_security.sql` lines 277–281:
  ```sql
  ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
  
  -- Append-only. Visible exclusively to SuperAdmin
  CREATE POLICY "audit_logs_select_super_admin"
      ON public.audit_logs FOR SELECT
      USING (public.is_super_admin());
  ```
- **The Defect**:
  RLS is enabled on `audit_logs`, but **zero INSERT policy exists**. Under PostgreSQL RLS rules, in the absence of an explicit `INSERT` policy, all `INSERT` operations initiated by non-service-role database connections (`anon` or `authenticated`) are rejected with:
  `ERROR: new row violates row-level security policy for table "audit_logs"`
- **Impact in Application Code**:
  Every admin service executes client-side audit logging:
  ```typescript
  // e.g., src/features/admin/services/admin-catalog-service.ts line 424
  try {
    await supabase.from('audit_logs').insert([{
      user_id: userRes.user.id,
      staff_email: userRes.user.email,
      action: 'PRODUCT_CREATE',
      entity_type: 'PRODUCT',
      ...
    }]);
  } catch {}
  ```
  Because the insertion errors are caught silently in `catch {}` blocks, the UI continues without crashing, but **no operational audit logs are ever saved to the database**. The audit log table remains empty, defeating the audit compliance mandate.

### 🚨 Critical Vulnerability 2: Deactivated Staff RLS Bypass (`is_active` Inconsistency)
- **Location**:
  - `20261118000001_initial_schema.sql` lines 98–127 (Helper function definitions).
  - `20261118000006_admin_dashboard_foundation.sql` lines 6–8 (`is_active` column addition).
- **The Defect**:
  In Migration 6, `is_active` was added to `staff_roles`:
  ```sql
  ALTER TABLE public.staff_roles
      ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
  ```
  However, the security functions that govern RLS policies across the entire database were **never updated**:
  ```sql
  CREATE OR REPLACE FUNCTION public.is_staff()
  RETURNS BOOLEAN AS $$
  BEGIN
      RETURN EXISTS (
          SELECT 1 FROM public.staff_roles WHERE user_id = auth.uid()
      );
  END;
  $$ LANGUAGE plpgsql SECURITY DEFINER STABLE;
  ```
- **Impact**:
  When a staff member is deactivated in `/admin/staff` (`is_active = FALSE`), the frontend UI blocks them from signing in (`StaffAuthContext.tsx`). However, if the ex-employee retains an active Supabase JWT or generates queries directly via PostgREST, `public.is_staff()`, `public.has_role()`, and `public.is_super_admin()` evaluate to `TRUE` because they do not check `is_active = TRUE`! The deactivated user can continue to read customer orders, modify products, or view financial records directly through Supabase APIs.

---

## 3. Storage Buckets and Media Architecture

Defined in `supabase/migrations/20261118000003_storage_buckets_and_policies.sql`:

| Bucket ID | Visibility | File Size Limit | Allowed MIME Types | Intended Purpose | Audit Status |
| :--- | :---: | :---: | :--- | :--- | :---: |
| `product-media` | Public | 10 MB | JPEG, PNG, WebP, AVIF | Product photography & galleries | **Compliant** |
| `brand-assets` | Public | 5 MB | SVG, PNG, WebP | Brand logos, campaign hero banners | **Compliant** |
| `user-uploads` | Private | 8 MB | JPEG, PNG, WebP | Return dispute customer photos | **Compliant** |
| `system-exports`| Private | 25 MB | PDF, CSV, JSON | Tax invoices, financial exports | **Compliant** |

### Storage Audit Findings:
1. **Missing Bucket for Procurement Invoices**:
   Migration 6 introduces `public.supplier_invoices` with a `document_url TEXT` column for vendor tax invoices and bills of entry. No dedicated bucket exists for supplier documents (`supplier-invoices` or `procurement-documents`), forcing uploads either into `brand-assets` (publicly exposed) or omitting file uploads entirely.
2. **Banner Media Routing**:
   The banner onboarding form at `/admin/marketing/banners/new` uploads images to `brand-assets`. This is compliant with public read policies.

---

## 4. Supabase Realtime Architecture

Enabled in `supabase/migrations/20261118000004_order_tracking_and_customer_requests.sql`:
- `public.orders` &rarr; Added to publication `supabase_realtime`
- `public.order_status_history` &rarr; Added to publication `supabase_realtime`
- `public.order_requests` &rarr; Added to publication `supabase_realtime`

### Realtime Audit Findings:
1. **Storefront Customer Portal**: Actively utilizes `supabase_realtime` on `/account/orders/[orderId]` for live progress bar animation upon courier updates.
2. **Admin Operations Cockpit**: The admin dashboard at `/admin` and orders list at `/admin/orders` do NOT subscribe to `supabase_realtime`. The admin team must manually refresh the page or change filters to see incoming customer orders or return requests.

---

## 5. Query Efficiency & Concurrency Hotspots

### A. Non-Atomic Stock Adjustments & Goods Receipts
In `src/features/admin/services/admin-procurement-service.ts` (`createAdminGoodsReceipt`) and `admin-inventory-service.ts` (`recordStockAdjustment`):
```typescript
// Current Pattern: Client-side read-modify-write
const { data: invRow } = await supabase
  .from('inventory')
  .select('available_stock')
  .eq('sku', sku)
  .single();

const newStock = (invRow?.available_stock || 0) + acceptedQuantity;

await supabase.from('inventory').upsert({
  sku, size, available_stock: newStock
});
```
- **Violation of Rule 11**: Read-modify-write cycles over HTTP without database row locking (`FOR UPDATE`) or atomic SQL increments (`available_stock = available_stock + $1`) are subject to race conditions and lost updates if a customer places an order while staff is receiving goods or adjusting stock.

### B. Unbounded Reads on Administrative Aggregations
In `src/features/admin/services/admin-dashboard-service.ts` (`fetchDashboardOverviewData`):
```typescript
const { data: productsData } = await supabase
  .from('products')
  .select('id, status, is_archived'); // Reads entire products table into memory
```
- For small inventories, memory overhead is negligible. For enterprise catalogs (10,000+ SKUs), this causes slow responses and excessive egress. Must be converted to PostgreSQL `count()` queries.
