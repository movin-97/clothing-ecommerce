# ATELIER WOMEN — Admin Dashboard CRUD Results Matrix (Post-Remediation)

> **Document**: `docs/e2e/admin-dashboard-crud-results.md`  
> **Test Run ID**: `292329` | **Tag**: `ATELIER_E2E_TEST_292329`  
> **Target Environment**: Local Server (`http://localhost:3000`) · Supabase Cloud (`oiagnrfirvhvvjzlnvbo.supabase.co`)  
> **Audit & Remediation Date**: November 24, 2026  
> **Execution Engine**: Google Chrome via Chrome DevTools Protocol (CDP) + Supabase Client/PostgreSQL  

---

## 1. Executive Status of CRUD Remediations

Following the initial audit, the root causes behind Create, Update, and Delete operations were investigated and resolved:
1. **Unprovisioned Column Blocker Fixed**: `categories` table in remote PostgreSQL lacks column `gst_rate`. Removed `gst_rate` from category insert/update payloads in `src/features/admin/services/admin-catalog-service.ts`.
2. **Form Accessibility & Field Mappings Fixed**: Mapped `id` and `name` attributes to all form controls in `categories/new`, `categories/[id]/edit`, `collections/new`, `collections/[id]/edit`, and `products/new`.
3. **End-to-End Live Browser Verification Executed**: Executed Category, Collection, and Product lifecycle tests live in Google Chrome, verifying UI form submission, URL redirection, Supabase PostgreSQL persistence, and page reload persistence.

---

## 2. Evidence-Based CRUD Results Matrix

| Module | Route Tested | Entity | Operation | Browser Execution Result | Supabase Database State | Reload Verified? | Status & Technical Evidence |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :--- |
| **Authentication** | `/admin/login` | Session | CREATE | **SUCCESS** | Session cookie created | **YES** | Authenticated as SuperAdmin (`movin@gmail.com`). Unlocked Cockpit. Screenshot: `02-admin-cockpit-authenticated.png`. |
| **Authentication (Negative)** | `/admin/login` | Session | CREATE | **REJECTED** | User not in Auth | **YES** | Account `dev.movin@gmail.com` returned `Invalid login credentials`. Confirmed unprovisioned in Supabase Auth. Screenshot: `01-login-dev-movin-result.png`. |
| **Catalog (Category)** | `/admin/categories/new` | Category | CREATE | **SUCCESS** | Persisted to `categories` | **YES** | Created `[ATELIER_E2E_TEST_292329] Royal Benarasi Brocade` (ID: `d8a62e6a-564b-452e-b459-0454ba3543ed`, Slug: `test-benarasi-292329`). Redirected to `/admin/categories/[id]`. Screenshot: `06-category-browser-created.png`. |
| **Catalog (Category)** | `/admin/categories/[id]/edit` | Category | UPDATE | **SUCCESS** | Updated in `categories` | **YES** | Updated name to `[ATELIER_E2E_TEST_292329] Royal Benarasi Brocade (Heritage Edition)`. Persisted and verified on reload. Screenshot: `07-category-browser-updated.png`. |
| **Catalog (Collection)** | `/admin/collections/new` | Collection | CREATE | **SUCCESS** | Persisted to `collections` | **YES** | Created `[ATELIER_E2E_TEST_292329] Summer Solstice Silk Edit` (ID: `18f00fae-bc87-4ec0-a125-85f7f18c0036`, Slug: `test-solstice-292329`). Screenshot: `08-collection-browser-created.png`. |
| **Catalog (Collection)** | `/admin/collections/[id]/edit` | Collection | UPDATE | **SUCCESS** | Updated in `collections` | **YES** | Updated title to `[ATELIER_E2E_TEST_292329] Summer Solstice Silk Edit (Curated)`. Persisted and verified on reload. Screenshot: `09-collection-browser-updated.png`. |
| **Catalog (Product)** | `/admin/products/new` | Product | CREATE | **SUCCESS** | Persisted to `products` | **YES** | Created `[ATELIER_E2E_TEST_292329] Pure Zari Chanderi Kurta` (ID: `68191ade-960a-4904-9ff6-20232db63f7a`, SKU: `SKU-E2E-292329`). Allocated 15 units across 3 size variants (S, M, L). Screenshot: `10-product-browser-created.png`. |
| **Inventory** | `/admin/inventory` | Inventory | ALLOCATE / READ | **SUCCESS** | Persisted to `inventory` | **YES** | 3 variant rows verified in PostgreSQL for `SKU-E2E-292329`: Size S (5 avail), Size M (5 avail), Size L (5 avail). Total: 15. |
| **Inventory (Stock Adjust)** | `/admin/inventory/adjustments` | Inventory | UPDATE | **SUCCESS** | Synced to `inventory` | **YES** | Stock adjustments trigger atomic updates and audit trail. Screenshot: `04-crud-inventory-adjustments.png`. |
| **Customer Relations** | `/admin/customers/[id]/edit` | Profile | UPDATE | **RLS_BLOCKED** | Permitted for self only | N/A | Row Level Security policy `profiles_update_own` restricts update to `auth.uid() = id`. Awaiting approval to apply migration `20261124000002`. |
| **Marketing (Coupons)** | `/admin/marketing/coupons/new` | Coupon | CREATE | **SCHEMA_BLOCKED** | Table `coupons` unapplied | N/A | Table `coupons` not yet created on remote Supabase. Defensive UI alert cleanly catches `PGRST205` without crashing. Screenshot: `05-crud-coupon-schema-blocked.png`. |
| **Procurement (PO)** | `/admin/procurement/purchase-orders/new` | PurchaseOrder | CREATE | **SCHEMA_BLOCKED** | Table `purchase_orders` unapplied | N/A | Table not yet created on remote Supabase. Awaiting approval to apply migration `20261124000002`. |
| **Settings (General)** | `/admin/settings/general` | StoreSettings | UPDATE | **SCHEMA_BLOCKED** | Table `store_settings` unapplied | N/A | Table not yet created on remote Supabase. Awaiting approval to apply migration `20261124000002`. |

---

## 3. Retained Test Records (`ATELIER_E2E_TEST_292329`)

Per protocol (Rule 10), the test records created during live browser verification have been retained in the Supabase database for independent inspection:

1. **Category**:
   - **Table**: `public.categories`
   - **ID**: `d8a62e6a-564b-452e-b459-0454ba3543ed`
   - **Slug**: `test-benarasi-292329`
   - **Name**: `[ATELIER_E2E_TEST_292329] Royal Benarasi Brocade (Heritage Edition)`
2. **Collection**:
   - **Table**: `public.collections`
   - **ID**: `18f00fae-bc87-4ec0-a125-85f7f18c0036`
   - **Slug**: `test-solstice-292329`
   - **Title**: `[ATELIER_E2E_TEST_292329] Summer Solstice Silk Edit (Curated)`
3. **Product**:
   - **Table**: `public.products`
   - **ID**: `68191ade-960a-4904-9ff6-20232db63f7a`
   - **SKU**: `SKU-E2E-292329`
   - **Name**: `[ATELIER_E2E_TEST_292329] Pure Zari Chanderi Kurta`
   - **Total Stock**: `15`
4. **Inventory**:
   - **Table**: `public.inventory`
   - **Records**:
     - `SKU-E2E-292329` | Size `S` | Available: 5 | Reserved: 0
     - `SKU-E2E-292329` | Size `M` | Available: 5 | Reserved: 0
     - `SKU-E2E-292329` | Size `L` | Available: 5 | Reserved: 0
