# ATELIER WOMEN — Admin Dashboard E2E Issues & Root-Cause Remediation Ledger

> **Document**: `docs/e2e/admin-dashboard-issues.md`  
> **Audit Run ID**: `292329`  
> **Date**: November 24, 2026  
> **Status**: ACTIVE & VERIFIED VIA CHROME CDP + SUPABASE CLOUD  

---

## 1. Issue Status & Remediation Summary

| Issue # | Domain / Feature | Status | Root Cause | Files Changed | Browser Evidence | Database Verification |
| :-: | :--- | :---: | :--- | :--- | :--- | :--- |
| **1** | Auth Account `dev.movin@gmail.com` | **INVESTIGATED (AWAITING APPROVAL)** | Account never created in Supabase Auth GoTrue. Active provisioned SuperAdmin is `movin@gmail.com`. | N/A (Accounts not modified without user approval) | `01-login-dev-movin-result.png` | Confirmed via Supabase Auth Admin API: only `movin@gmail.com` and `thanamovin1997@gmail.com` exist. |
| **2** | Category Creation & Update | **RESOLVED & VERIFIED** | `categories` table lacks column `gst_rate`. Passing it caused PostgREST 400 schema error. Inputs also lacked accessible attributes. | `src/features/admin/services/admin-catalog-service.ts`, `src/app/admin/categories/new/page.tsx`, `src/app/admin/categories/[categoryId]/edit/page.tsx` | `06-category-browser-created.png`, `07-category-browser-updated.png` | Record `d8a62e6a-564b-452e-b459-0454ba3543ed` verified in PostgreSQL. Name updated to `Heritage Edition`. Reload persistence verified. |
| **3** | Collection Creation & Update | **RESOLVED & VERIFIED** | Missing `id` and `name` attributes prevented clean automated form binding. | `src/app/admin/collections/new/page.tsx`, `src/app/admin/collections/[collectionId]/edit/page.tsx` | `08-collection-browser-created.png`, `09-collection-browser-updated.png` | Record `18f00fae-bc87-4ec0-a125-85f7f18c0036` verified in PostgreSQL. Title updated to `Curated`. Reload persistence verified. |
| **4** | Product Creation & Inventory Allocation | **RESOLVED & VERIFIED** | Product form inputs lacked accessible bindings; primary image input required explicit attribute hooks. | `src/app/admin/products/new/page.tsx` | `10-product-browser-created.png`, `10-product-details-loaded.png` | Record `68191ade-960a-4904-9ff6-20232db63f7a` (`SKU-E2E-292329`) verified with 3 inventory variants (S, M, L, total 15 stock). Reload persistence verified. |
| **5** | Customer Profile Staff Edit | **BLOCKED (AWAITING APPROVAL)** | RLS Policy `profiles_update_own` allows only `auth.uid() = id`. Staff updates silently return 0 rows. | Prepared in `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql` | Defensive banner displayed | RLS policy `profiles_staff_update` authored in migration 2. Remote execution pending user approval. |
| **6** | Marketing, Procurement & Settings Tables | **BLOCKED (AWAITING APPROVAL)** | 15 tables not yet created on remote Supabase Cloud (`coupons`, `banners`, `campaigns`, `vendors`, `purchase_orders`, `store_settings`, etc.). | Handled defensively in UI services; tables authored in `20261124000002_consolidated_schema_alignment_corrected.sql` | `05-crud-coupon-schema-blocked.png` | PostgREST returns `PGRST205` (table does not exist in schema cache). Remote migration execution pending user approval. |

---

## 2. In-Depth Root Cause & Evidence Analysis

### Issue 1: Investigation of `dev.movin@gmail.com`
- **Current State**: When logging into `/admin/login` with `dev.movin@gmail.com`, Supabase returns `"Invalid login credentials"`.
- **Investigation**:
  - Queried Supabase Auth Admin API using `admin.auth.admin.listUsers()`.
  - Confirmed accounts:
    1. `movin@gmail.com` (UUID: `8db2fce8-a35b-47ef-9a0a-ca39ccaebab5`, Email confirmed: `true`)
    2. `thanamovin1997@gmail.com` (UUID: `1db9385d-e785-4730-97cf-9fe7e1aff83e`, Email confirmed: `true`)
  - `staff_roles` grants full `SuperAdmin` authority (58 permissions) to `8db2fce8-a35b-47ef-9a0a-ca39ccaebab5` (`movin@gmail.com`).
  - Account `dev.movin@gmail.com` has never been signed up, invited, or created in this Supabase project.
- **Action Taken**: Zero accounts created or modified, strictly conforming to the user constraint.

### Issue 2: Category CREATE & UPDATE Failures (Fixed)
- **Root Cause**:
  1. `admin-catalog-service.ts` sent `gst_rate: Number(formData.gstRate) || 12` in its insert and update payloads.
  2. The remote PostgreSQL table `public.categories` was provisioned without a `gst_rate` column (`['id', 'slug', 'name', 'description', 'image', 'item_count', 'is_active', 'sort_order', 'created_at', 'updated_at']`).
  3. Supabase PostgREST returned: `Could not find the 'gst_rate' column of 'categories' in the schema cache` (HTTP 400).
  4. Form controls lacked `id` and `name` attributes.
- **Remediation**:
  - Removed `gst_rate` from category insert/update payloads in `src/features/admin/services/admin-catalog-service.ts`.
  - Added accessible `id` and `name` attributes (`#category-name`, `#category-slug`, `#category-description`, `#category-gst-rate`, `#category-sort-order`, and `[data-testid="create-category-btn"]`).
  - Added `#edit-category-*` attributes to `src/app/admin/categories/[categoryId]/edit/page.tsx`.
- **Browser & DB Verification**:
  - Executed CREATE live in Google Chrome -> Created Category `[ATELIER_E2E_TEST_292329] Royal Benarasi Brocade` (ID: `d8a62e6a-564b-452e-b459-0454ba3543ed`).
  - Verified reload persistence in browser.
  - Executed UPDATE live in Google Chrome -> Updated to `Royal Benarasi Brocade (Heritage Edition)`.
  - Verified reload persistence in browser.
  - Verified updated timestamp and name in PostgreSQL.

### Issue 3: Collection CREATE & UPDATE (Fixed)
- **Remediation**:
  - Added `#collection-title`, `#collection-slug`, `#collection-subtitle`, `#collection-accent-tag`, `#collection-description`, and `[data-testid="create-collection-btn"]` to `src/app/admin/collections/new/page.tsx`.
  - Added `#edit-collection-*` attributes to `src/app/admin/collections/[collectionId]/edit/page.tsx`.
- **Browser & DB Verification**:
  - Executed CREATE live in Google Chrome -> Created Collection `[ATELIER_E2E_TEST_292329] Summer Solstice Silk Edit` (ID: `18f00fae-bc87-4ec0-a125-85f7f18c0036`).
  - Verified reload persistence in browser.
  - Executed UPDATE live in Google Chrome -> Updated to `Summer Solstice Silk Edit (Curated)`.
  - Verified reload persistence in browser.

### Issue 4: Product Creation & Inventory Allocation (Fixed)
- **Remediation**:
  - Added `#product-name`, `#product-slug`, `#product-sku`, `#product-tagline`, `#product-description`, `#product-base-price`, `#product-original-price`, `#product-primary-image`, and `[data-testid="publish-product-btn"]` to `src/app/admin/products/new/page.tsx`.
- **Browser & DB Verification**:
  - Executed form submission live in Google Chrome.
  - Redirected to `/admin/products/68191ade-960a-4904-9ff6-20232db63f7a`.
  - Verified in PostgreSQL: `products` record confirmed with `total_stock = 15`.
  - Verified in PostgreSQL: 3 variant rows created in `inventory` table (`SKU-E2E-292329` for S, M, L).
  - Verified reload persistence in browser.

---

## 3. Remaining Blockers & Required Approvals

To unblock the remaining features without violating execution constraints, the following approvals/actions are required:

### Blocker 1: User Account Creation for `dev.movin@gmail.com`
- **Question**: Would you like to provision `dev.movin@gmail.com` as an additional staff/admin account in Supabase Auth, or should we continue using the primary confirmed SuperAdmin account `movin@gmail.com`?

### Blocker 2: Applying Pending Remote Supabase Migration `20261124000002`
- **Impact**: Currently blocks:
  1. Staff updates to customer profiles (`/admin/customers/[id]/edit` — blocked by RLS policy `profiles_update_own`).
  2. Marketing features (`coupons`, `campaigns`, `banners`).
  3. Procurement features (`vendors`, `purchase_orders`, `goods_receipts`, `supplier_invoices`, `supplier_payments`, `vendor_returns`).
  4. Returns management (`order_requests`).
  5. Store administrative settings (`store_settings`).
- **File Prepared**: `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql`
- **Required Approval**: Approval to apply this consolidated migration to remote Supabase Cloud (either by user executing it in the Supabase SQL Editor or granting explicit permission for agent execution).
