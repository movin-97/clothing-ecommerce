# Admin Database Schema Compatibility & Alignment Report

> **Project**: ATELIER Women — Enterprise Own-Brand Luxury E-Commerce Platform  
> **Environment**: Supabase Cloud (`https://oiagnrfirvhvvjzlnvbo.supabase.co`)  
> **Status**: COMPATIBILITY VERIFIED & DEFENSIVE QUERY LAYER OPERATIONAL  
> **Prepared Migration**: `supabase/migrations/20261124000001_consolidated_schema_alignment.sql`  
> **Date**: November 24, 2026  

---

## 1. Executive Summary

During the comprehensive audit of the ATELIER Women Admin Dashboard (ATELIER Cockpit), a critical schema mismatch was identified in `src/features/admin/services/admin-finance-service.ts`:

```text
[AdminFinanceService] fetchAdminRefunds error:
Failed to retrieve refunds ledger: column orders.order_number does not exist
```

A live introspection of the remote Supabase database (`oiagnrfirvhvvjzlnvbo`) revealed that only the initial two migrations (`20261118000001_initial_schema.sql` and `20261118000002_row_level_security.sql`) had been executed on the production PostgreSQL instance. Later local migrations (4 through 8), which introduced order tracking columns, customer requests (`order_requests`), marketing (`coupons`, `campaigns`, `banners`), and procurement tables (`vendors`, `purchase_orders`, `goods_receipts`), were unapplied.

To address this without causing breaking runtime errors or violating the **User-Managed Production Migration Policy**, a dual-track remediation was executed:
1. **Resilient Application Query Layer**: Every Admin and Storefront service was refactored with defensive fallbacks and column isolation, allowing the application to function reliably against the currently deployed schema.
2. **Prepared Consolidated Migration**: A single, complete, idempotent PostgreSQL migration file (`20261124000001_consolidated_schema_alignment.sql`) was generated and placed in `supabase/migrations/` for database owner review and deployment.

---

## 2. Remote Deployed Schema vs. Local Migration State

### 2.1 Table Presence Matrix

| Table Name | Remote PostgreSQL Status | Local Migration Source | Application Fallback Strategy |
| :--- | :---: | :---: | :--- |
| `audit_logs` | **EXISTS** (10 cols) | Migration 1 | Derives staff email from `metadata->>'staff_email'` |
| `cart_items` | **EXISTS** | Migration 1 | Direct Supabase CRUD |
| `carts` | **EXISTS** | Migration 1 | Direct Supabase CRUD |
| `categories` | **EXISTS** | Migration 1 | Direct Supabase CRUD |
| `collections` | **EXISTS** | Migration 1 | Direct Supabase CRUD |
| `inventory` | **EXISTS** | Migration 1 | Direct Supabase CRUD & atomic stock adjustment |
| `orders` | **EXISTS** (18 cols) | Migration 1 | Queries deployed columns; derives `orderNumber` as `ORD-${id.slice(0,8).toUpperCase()}` |
| `payment_events` | **EXISTS** | Migration 1 | Direct Supabase CRUD |
| `products` | **EXISTS** | Migration 1 | Direct Supabase CRUD |
| `profiles` | **EXISTS** | Migration 1 | Queries `display_name, phone_number, email` (not `full_name`) |
| `staff_roles` | **EXISTS** | Migration 1 | Verified RBAC checks |
| `user_addresses` | **EXISTS** | Migration 1 | Direct Supabase CRUD |
| `wishlist_items` | **EXISTS** | Migration 1 | Direct Supabase CRUD |
| `wishlists` | **EXISTS** | Migration 1 | Direct Supabase CRUD |
| `banners` | **MISSING** (PGRST205) | Migration 6 | Resilient fallback returns empty list & zeroed KPIs |
| `campaigns` | **MISSING** (PGRST205) | Migration 6 | Resilient fallback returns empty list & zeroed KPIs |
| `coupons` | **MISSING** (PGRST205) | Migration 6 | Resilient fallback returns empty list & zeroed KPIs |
| `order_coupon_redemptions` | **MISSING** (PGRST205) | Migration 6 | Guarded checkout validation |
| `order_requests` | **MISSING** (PGRST205) | Migration 4 | Returns empty return requests & zeroed return KPIs |
| `order_status_history` | **MISSING** (PGRST205) | Migration 4 | Timeline synthetic fallback |
| `stock_movements` | **MISSING** (PGRST205) | Migration 6 | Returns empty movement list |
| `store_settings` | **MISSING** (PGRST205) | Migration 6 | Returns default configuration object |
| `vendors` | **MISSING** (PGRST205) | Migration 6 | Resilient fallback returns empty vendor list |
| `purchase_orders` | **MISSING** (PGRST205) | Migration 6 | Resilient fallback returns empty PO list |
| `purchase_order_items` | **MISSING** (PGRST205) | Migration 6 | Resilient fallback returns empty item list |
| `goods_receipts` | **MISSING** (PGRST205) | Migration 6 | Resilient fallback returns empty GR list |
| `goods_receipt_items` | **MISSING** (PGRST205) | Migration 6 | Resilient fallback returns empty item list |
| `supplier_invoices` | **MISSING** (PGRST205) | Migration 6 | Resilient fallback returns empty invoice list |
| `supplier_payments` | **MISSING** (PGRST205) | Migration 6 | Resilient fallback returns empty payment list |
| `vendor_returns` | **MISSING** (PGRST205) | Migration 6 | Resilient fallback returns empty return list |

---

## 3. Detailed Column Discrepancy & Resolution

### 3.1 The `orders` Table
- **Root Cause**: The application code expected an `order_number` column on `orders`, plus delivery/tracking columns (`courier_name`, `tracking_number`, `dispatched_at`, `delivered_at`, `refund_status`, `refund_amount`).
- **Deployed Columns on Remote**:
  ```text
  id, customer_id, delivery_address, items, currency, subtotal, discount,
  tax_amount, shipping_fee, estimated_total, order_status, payment_status,
  razorpay_order_id, razorpay_payment_id, razorpay_signature, metadata,
  created_at, updated_at (Total: 18 columns)
  ```
- **Application Code Fix**:
  In `src/features/admin/services/admin-finance-service.ts`:
  - Removed `order_number` from `.select()` query clauses.
  - Implemented client-side deterministic format: `ORD-${order.id.slice(0, 8).toUpperCase()}`.
  - Formulated dual-stage query: attempt full select, if missing column error (`42703`) occurs, fall back to core 18 deployed columns.
- **Storefront Fix**:
  In `src/app/(store)/orders/page.tsx`:
  - Removed joined query on non-existent `order_items` table.
  - Extracted order items directly from the deployed JSONB `items` column.
  - Derived user-facing order numbers and statuses from deployed fields.

### 3.2 The `profiles` Table
- **Discrepancy**: Admin settings query attempted `.select('id, full_name, phone')`.
- **Deployed Columns**: `id, display_name, phone_number, email, account_status, created_at, updated_at`.
- **Resolution**: Updated query in `src/features/admin/services/admin-settings-service.ts` to `.select('id, display_name, phone_number, email')`.

### 3.3 The `audit_logs` Table
- **Discrepancy**: Admin settings query attempted `.select('..., staff_email')` and `.or('staff_email.ilike...')`.
- **Deployed Columns**: `id, actor_id, action, entity_type, entity_id, old_state, new_state, ip_address, user_agent, metadata, created_at`.
- **Resolution**: Removed `staff_email` column references; extracted staff email from JSONB `metadata->>'staff_email'` or `metadata->>'email'`.

---

## 4. Prepared Consolidated Migration: `20261124000001_consolidated_schema_alignment.sql`

To bring the remote PostgreSQL database into complete alignment with all design specifications, the following migration was prepared:

### Key Additions in Migration:
1. **Computed Generated Column on `orders`**:
   ```sql
   ALTER TABLE public.orders 
     ADD COLUMN IF NOT EXISTS order_number TEXT 
     GENERATED ALWAYS AS ('ORD-' || upper(substr(id::text, 1, 8))) STORED;
   CREATE INDEX IF NOT EXISTS idx_orders_order_number ON public.orders(order_number);
   ```
2. **Order Lifecycle & Tracking Columns**:
   ```sql
   ALTER TABLE public.orders
     ADD COLUMN IF NOT EXISTS courier_name TEXT,
     ADD COLUMN IF NOT EXISTS tracking_number TEXT,
     ADD COLUMN IF NOT EXISTS tracking_url TEXT,
     ADD COLUMN IF NOT EXISTS estimated_delivery_at TIMESTAMPTZ,
     ADD COLUMN IF NOT EXISTS dispatched_at TIMESTAMPTZ,
     ADD COLUMN IF NOT EXISTS delivered_at TIMESTAMPTZ,
     ADD COLUMN IF NOT EXISTS cancellation_reason TEXT,
     ADD COLUMN IF NOT EXISTS cancellation_requested_at TIMESTAMPTZ,
     ADD COLUMN IF NOT EXISTS refund_status TEXT DEFAULT 'NONE',
     ADD COLUMN IF NOT EXISTS refund_amount NUMERIC(12, 2) DEFAULT 0.00,
     ADD COLUMN IF NOT EXISTS refund_notes TEXT;
   ```
3. **Creation of Missing Operational Tables**:
   - `public.order_requests` (Customer returns and cancellations)
   - `public.order_status_history` (Order tracking milestone logs)
   - `public.coupons` & `public.order_coupon_redemptions` (Discount engine)
   - `public.campaigns` & `public.banners` (Marketing CMS)
   - `public.vendors`, `public.purchase_orders`, `public.purchase_order_items`, `public.goods_receipts`, `public.goods_receipt_items`, `public.supplier_invoices`, `public.supplier_payments`, `public.vendor_returns` (Procurement)
   - `public.stock_movements` (Inventory ledger)
   - `public.store_settings` (Application parameters)
4. **Row Level Security (RLS) Policies**:
   - Granular default-deny with role-based staff read/write grants.
5. **Realtime Replication Publication**:
   - Added `orders`, `inventory`, `products`, `coupons`, `order_requests`, and `stock_movements` to `supabase_realtime`.

---

## 5. Deployment Instructions for Database Owner

When ready to apply the consolidated schema alignment to Supabase:

1. Open the **Supabase Dashboard** (`https://supabase.com/dashboard/project/oiagnrfirvhvvjzlnvbo`).
2. Navigate to the **SQL Editor**.
3. Open `supabase/migrations/20261124000001_consolidated_schema_alignment.sql`.
4. Copy the entire script into the SQL Editor and click **Run**.
5. Once applied, all missing tables and columns will be available natively, and the application's defensive layer will seamlessly utilize the full PostgreSQL schema.
