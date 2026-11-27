# ATELIER WOMEN — Consolidated Migration Audit Report

> **Migration Under Audit**: `supabase/migrations/20261124000001_consolidated_schema_alignment.sql`  
> **Target Database**: Supabase Cloud PostgreSQL 15 (`https://oiagnrfirvhvvjzlnvbo.supabase.co`)  
> **Audit Status**: PENDING CORRECTIONS (DO NOT DEPLOY IN CURRENT STATE)  
> **Date**: November 24, 2026  

---

## 1. Executive Summary

A comprehensive architectural and security audit of the prepared migration file `supabase/migrations/20261124000001_consolidated_schema_alignment.sql` was conducted against the live Supabase schema (`oiagnrfirvhvvjzlnvbo`), previously applied migrations (1 and 2), and application services.

### Critical Finding: The "Default-Deny Lockout" Vulnerability
While the migration correctly runs `ALTER TABLE public.<table_name> ENABLE ROW LEVEL SECURITY;` on all 16 new tables (lines 315–330), **it does not define any `CREATE POLICY` statements for them**.
In PostgreSQL, enabling RLS on a table without creating policies creates an impenetrable default-deny wall. If applied as-is:
- All storefront shoppers would be blocked from viewing active coupons (`public.coupons`) or marketing hero banners (`public.banners`).
- All staff dashboard operations performed from browser clients using Supabase Auth (non-service-role) would return zero records or `42501 permission denied`.
- Customers would be blocked from submitting return or cancellation requests (`public.order_requests`).

---

## 2. Forensic Analysis of Proposed Changes

### 2.1 Safe & Approved Changes

| Section | Object / Statement | Analysis & Safety Assessment |
| :--- | :--- | :--- |
| **Section 1** | `ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS courier_name TEXT...` | **SAFE**: Uses `IF NOT EXISTS` and non-null defaults with checks (`refund_amount >= 0`, `refund_status DEFAULT 'NONE'`). Non-destructive. |
| **Section 1** | `ADD COLUMN order_number TEXT GENERATED ALWAYS AS ('ORD-' || upper(substr(id::text, 1, 8))) STORED` | **SAFE**: Computes deterministically from primary key UUID. Backfilled automatically without locks. |
| **Section 1** | Partial indexes: `idx_orders_tracking`, `idx_orders_refund_status`, `idx_orders_order_number` | **SAFE**: Optimal B-tree indexes using `IF NOT EXISTS`. Minimizes index size using `WHERE` clauses. |
| **Section 2** | `CREATE TABLE IF NOT EXISTS public.order_status_history` | **SAFE**: Clean audit ledger with `ON DELETE CASCADE` to `orders(id)`. |
| **Section 3** | `CREATE TABLE IF NOT EXISTS public.order_requests` | **SAFE**: Strict check constraints on `request_type` and `status`. Proper foreign keys to `orders` and `auth.users`. |
| **Section 4** | Procurement Tables (`vendors`, `purchase_orders`, `purchase_order_items`, `goods_receipts`, etc.) | **SAFE**: Relational design enforces integrity via `ON DELETE RESTRICT` on vendor references, preventing accidental vendor deletion with active purchase orders. |
| **Section 5** | Marketing Tables (`coupons`, `campaigns`, `banners`, `store_settings`) | **SAFE**: Proper uniqueness constraints (`coupons.code`, `campaigns.slug`, `store_settings.key`). |
| **Section 6** | `ALTER TABLE public.staff_roles ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;` | **SAFE**: Aligns with active staff check in `is_staff` RPC. |

---

### 2.2 Conflicting & Fragile Changes

#### Conflict 1: Redundant / Disconnected `audit_logs.staff_email` Column (Lines 308–309)
```sql
ALTER TABLE public.audit_logs
    ADD COLUMN IF NOT EXISTS staff_email TEXT;
```
- **Audit Finding**: In Migration 1 (`20261118000001_initial_schema.sql`), `audit_logs` was designed with `metadata JSONB` and `user_id UUID`. All administrative services (`admin-audit-helper.ts`, `log_admin_audit_event`) log staff email inside `metadata->>'staff_email'`.
- **Risk**: Adding a top-level `staff_email` column without a backfill trigger will leave all existing and future RPC-logged records with `staff_email = NULL`, creating data inconsistency.
- **Correction**: Either remove this column (since application queries already use `metadata->>'staff_email'`) or include an automatic trigger that populates `staff_email` from `metadata->>'staff_email'`.

#### Conflict 2: Fragile Realtime Publication Alteration (Lines 333–347)
```sql
DO $$
BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE 
        public.orders, public.products, public.inventory, ...;
EXCEPTION
    WHEN duplicate_object THEN NULL;
    WHEN undefined_object THEN NULL;
END $$;
```
- **Audit Finding**: In PostgreSQL, `ALTER PUBLICATION ... ADD TABLE` with multiple comma-separated tables is atomic; if any table is already in `supabase_realtime` (such as `orders`, `products`, `inventory` from Migration 1), PostgreSQL throws `42710 (duplicate_object)` and rolls back the **entire statement**, meaning none of the new tables (`coupons`, `banners`, `order_requests`) get added!
- **Correction**: Add tables individually inside a loop or inspect `pg_publication_tables`:
  ```sql
  DO $$
  DECLARE
      t text;
  BEGIN
      FOREACH t IN ARRAY ARRAY['orders', 'products', 'inventory', 'categories', 'collections', 'coupons', 'banners', 'order_requests']
      LOOP
          IF NOT EXISTS (SELECT 1 FROM pg_publication_tables WHERE pubname = 'supabase_realtime' AND tablename = t) THEN
              EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE public.%I', t);
          END IF;
      END LOOP;
  END $$;
  ```

---

### 2.3 Missing Row Level Security (RLS) Policies (CRITICAL)

The migration enables RLS on 16 tables but defines zero policies. The following policies must be added to prevent total default-deny lockout:

```sql
-- 1. Coupons: Public can view active coupons; Staff can manage all
CREATE POLICY "Public can view active coupons" ON public.coupons
    FOR SELECT TO public
    USING (is_active = true AND (valid_until IS NULL OR valid_until > now()));

CREATE POLICY "Staff can manage coupons" ON public.coupons
    FOR ALL TO authenticated
    USING (public.has_permission(auth.uid(), 'PROMOTION_MANAGE'))
    WITH CHECK (public.has_permission(auth.uid(), 'PROMOTION_MANAGE'));

-- 2. Banners: Public can view active banners; Staff can manage all
CREATE POLICY "Public can view active banners" ON public.banners
    FOR SELECT TO public
    USING (is_active = true AND (end_date IS NULL OR end_date > now()));

CREATE POLICY "Staff can manage banners" ON public.banners
    FOR ALL TO authenticated
    USING (public.has_permission(auth.uid(), 'CONTENT_MANAGE'))
    WITH CHECK (public.has_permission(auth.uid(), 'CONTENT_MANAGE'));

-- 3. Customer Return Requests: Customers manage own; Staff manage all
CREATE POLICY "Customers view own return requests" ON public.order_requests
    FOR SELECT TO authenticated
    USING (customer_id = auth.uid());

CREATE POLICY "Customers create own return requests" ON public.order_requests
    FOR INSERT TO authenticated
    WITH CHECK (customer_id = auth.uid());

CREATE POLICY "Staff manage all return requests" ON public.order_requests
    FOR ALL TO authenticated
    USING (public.has_permission(auth.uid(), 'RETURN_APPROVE'))
    WITH CHECK (public.has_permission(auth.uid(), 'RETURN_APPROVE'));

-- 4. Procurement Tables: Staff restricted access
CREATE POLICY "Staff view vendors" ON public.vendors
    FOR SELECT TO authenticated
    USING (public.is_staff(auth.uid()));

CREATE POLICY "Staff manage vendors" ON public.vendors
    FOR ALL TO authenticated
    USING (public.has_permission(auth.uid(), 'PURCHASE_MANAGE'))
    WITH CHECK (public.has_permission(auth.uid(), 'PURCHASE_MANAGE'));

CREATE POLICY "Staff view purchase orders" ON public.purchase_orders
    FOR SELECT TO authenticated
    USING (public.is_staff(auth.uid()));

CREATE POLICY "Staff manage purchase orders" ON public.purchase_orders
    FOR ALL TO authenticated
    USING (public.has_permission(auth.uid(), 'PURCHASE_MANAGE'))
    WITH CHECK (public.has_permission(auth.uid(), 'PURCHASE_MANAGE'));

-- Repeat for goods_receipts, supplier_invoices, supplier_payments, vendor_returns
```

---

## 3. Deployment Prerequisites & Required Corrections

Before this migration can be safely approved and applied by the database owner:
1. **Fix RLS Default-Deny**: Incorporate complete RBAC and customer policies for all 16 tables.
2. **Fix Realtime Publication Loop**: Replace comma-separated table addition with idempotent per-table existence checks.
3. **Validate Existing Data in `orders`**: Confirm that existing order rows do not contain corrupt primary key UUIDs that could break the generated column formula.
4. **Author Down/Rollback Script**: Ensure a corresponding revert script is available in case of unexpected execution failures.
