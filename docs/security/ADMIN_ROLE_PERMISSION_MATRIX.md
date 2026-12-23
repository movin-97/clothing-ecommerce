# Admin Role, Permission & Navigation Matrix Audit — Elavin Fashion Hub

**Date:** 2026-12-23
**Supabase Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`, `production`)
**Authoritative Code Sources:**
- `src/types/index.ts` (`StaffRole`, `Permission`)
- `src/lib/rbac/admin-permissions.ts` (`KNOWN_PERMISSIONS`, `ADMIN_ROUTE_PERMISSIONS`, `filterAdminNavigation`)
- `src/config/admin-navigation.ts` (`ADMIN_NAVIGATION`)
- `src/features/admin/services/admin-settings-service.ts` (`ALL_ROLES_CATALOG`)
- `supabase/functions/invite-staff-member/index.ts` (`DEFAULT_ROLE_PERMISSIONS`)

---

## 1. SuperAdmin Bootstrap Validation Summary
- **Table & columns:** `public.staff_roles` (`id`, `user_id`, `role`, `permissions TEXT[]`, `is_active BOOLEAN`, `created_at`, `updated_at`)
- **Constraint:** `UNIQUE(user_id, role)` — and because `src/proxy.ts`, `StaffAuthContext.tsx`, and Edge Functions use `.maybeSingle()` filtering `user_id = ... AND is_active = true`, **each user must have exactly ONE active row** in `public.staff_roles`.
- **CHECK constraint (`staff_roles_role_check`):** Allows 12 labels:
  - 9 active TypeScript/application roles: `SuperAdmin`, `ProductManager`, `InventoryManager`, `OrderManager`, `FinanceManager`, `MarketingManager`, `ProcurementManager`, `CustomerSupport`, `Analyst`
  - 3 legacy DB-only labels (not in `StaffRole` union or `ALL_ROLES_CATALOG`): `Admin`, `Manager`, `Staff`
- **Is an empty `permissions` array (`'{}'`) valid for `SuperAdmin`?**
  - **Yes** for active `SuperAdmin`: `public.has_permission()`, `hasStrictPermission()`, `canAccessAdminRoute()`, and `invite-staff-member` all grant access when `role = 'SuperAdmin' AND is_active = true` regardless of `permissions`.
  - **Best practice:** Still store all **59** canonical permission keys in `permissions` for complete clarity in UI tables and audit logs.
- **No `user_metadata` trust:** Authorization reads strictly from `public.staff_roles` via RLS/service role.

---

## 2. Canonical Permission Count & Confirmed Mismatch Resolved
Previously reported `58` vs `59` discrepancy — verified programmatically across every file:

| File | Count | Unique | Diff vs `src/types/index.ts` |
| :--- | :---: | :---: | :--- |
| `src/types/index.ts` (`Permission`) | **59** | 59 | — |
| `src/lib/rbac/admin-permissions.ts` (`KNOWN_PERMISSIONS`) | **59** | 59 | None |
| `src/features/admin/services/admin-settings-service.ts` (`SuperAdmin`) | **59** | 59 | None |
| `supabase/functions/invite-staff-member/index.ts` (`SuperAdmin`) | **59** | 59 | None |
| `src/app/admin/roles/page.tsx` (`PERMISSION_TAXONOMY`) | ~~56~~ → **59** | 59 | **Fixed:** added `DASHBOARD_VIEW`, `REPORT_VIEW`, `REPORT_EXPORT` and changed hardcoded `of 58 Total` to `{KNOWN_PERMISSIONS.size}` |

---

## 3. Parent Navigation Group Evaluation (Verified Fixed)
`ADMIN_NAVIGATION_GROUPS` carries legacy `group.permission` properties (e.g. `PRODUCT_VIEW` on `catalog`, `PROCUREMENT_VIEW` on `procurement`, `MARKETING_MANAGE` on `marketing`, `REPORT_VIEW` on `reports`, `STORE_SETTINGS_VIEW` on `administration`).

In `filterAdminNavigation()` ([admin-permissions.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/lib/rbac/admin-permissions.ts)):
- **Each child item is evaluated strictly against its own `permission`.**
- **A parent group is displayed whenever at least 1 child item is permitted.**
- **A parent permission never automatically grants access to sibling children.**
- **Both expanded and collapsed sidebars render the exact same filtered `visibleNavigation` tree.**

---

## 4. Complete 38-Item Navigation-to-Permission Matrix

| Group | Nav Item | Route | Required Permission | Server Guard (`proxy.ts`) | Shell Guard (`layout.tsx`) |
| :--- | :--- | :--- | :--- | :---: | :---: |
| Overview | Dashboard | `/admin` | `DASHBOARD_VIEW` | ✅ | ✅ |
| Sales & Orders | Orders | `/admin/orders` | `ORDER_VIEW` | ✅ | ✅ |
| Marketing | Marketing Hub | `/admin/marketing` | `MARKETING_MANAGE` | ✅ | ✅ |
| Marketing | Discount Vouchers | `/admin/marketing/coupons` | `COUPON_VIEW` | ✅ | ✅ |
| Marketing | Sales Campaigns | `/admin/marketing/campaigns` | `MARKETING_MANAGE` | ✅ | ✅ |
| Marketing | Storefront Banners | `/admin/marketing/banners` | `MARKETING_MANAGE` | ✅ | ✅ |
| Marketing | Content Pages | `/admin/cms` | `CMS_EDIT` (`CMS_VIEW` on route) | ✅ | ✅ |
| Customer | Customer Directory | `/admin/customers` | `CUSTOMER_VIEW` | ✅ | ✅ |
| Stock Mgmt | Stock Overview | `/admin/inventory` | `INVENTORY_VIEW` | ✅ | ✅ |
| Stock Mgmt | Stock History | `/admin/inventory/movements` | `INVENTORY_VIEW` | ✅ | ✅ |
| Stock Mgmt | Low Stock Alerts | `/admin/inventory/low-stock` | `INVENTORY_VIEW` | ✅ | ✅ |
| Catalog | Products | `/admin/products` | `PRODUCT_VIEW` | ✅ | ✅ |
| Catalog | Categories | `/admin/categories` | `CATEGORY_MANAGE` | ✅ | ✅ |
| Catalog | Varieties | `/admin/varieties` | `CATEGORY_MANAGE` | ✅ | ✅ |
| Catalog | Collections | `/admin/collections` | `COLLECTION_MANAGE` | ✅ | ✅ |
| Catalog | Reviews Management | `/admin/reviews` | `REVIEW_VIEW` | ✅ | ✅ |
| Finance | Payments Ledger | `/admin/payments` | `PAYMENT_VIEW` | ✅ | ✅ |
| Reports | Analytics Hub | `/admin/reports` | `REPORT_VIEW` | ✅ | ✅ |
| Reports | Sales Analytics | `/admin/reports/sales` | `REPORT_VIEW` | ✅ | ✅ |
| Reports | Order Trends | `/admin/reports/orders` | `REPORT_VIEW` | ✅ | ✅ |
| Reports | Product Performance | `/admin/reports/products` | `REPORT_VIEW` | ✅ | ✅ |
| Reports | Inventory Analytics | `/admin/reports/inventory` | `REPORT_VIEW` | ✅ | ✅ |
| Reports | Customer Insights | `/admin/reports/customers` | `REPORT_VIEW` | ✅ | ✅ |
| Reports | Financial P&L | `/admin/reports/finance` | `FINANCE_REPORT_VIEW` | ✅ | ✅ |
| Reports | Procurement Summary | `/admin/reports/procurement` | `REPORT_VIEW` | ✅ | ✅ |
| Procurement | Vendors | `/admin/procurement/vendors` | `PROCUREMENT_VIEW` | ✅ | ✅ |
| Procurement | Purchase Orders | `/admin/procurement/purchase-orders` | `PROCUREMENT_VIEW` | ✅ | ✅ |
| Procurement | Receive Inventory (GRN) | `/admin/procurement/goods-receipts` | `PROCUREMENT_RECEIVE` | ✅ | ✅ |
| Procurement | Supplier Invoices | `/admin/supplier-invoices` | `PROCUREMENT_VIEW` | ✅ | ✅ |
| Procurement | Supplier Payments | `/admin/supplier-payments` | `SUPPLIER_PAYMENT_RECORD` | ✅ | ✅ |
| Procurement | Vendor Returns | `/admin/vendor-returns` | `PROCUREMENT_VIEW` | ✅ | ✅ |
| Procurement | Procurement Reports | `/admin/procurement/reports` | `REPORT_VIEW` | ✅ | ✅ |
| Administration | General Store Settings | `/admin/settings/general` | `STORE_SETTINGS_VIEW` | ✅ | ✅ |
| Administration | GST & Tax Settings | `/admin/settings/tax` | `STORE_SETTINGS_VIEW` | ✅ | ✅ |
| Administration | Shipping Rules | `/admin/settings/shipping` | `STORE_SETTINGS_VIEW` | ✅ | ✅ |
| Administration | Staff Team | `/admin/staff` | `STAFF_VIEW` | ✅ | ✅ |
| Administration | Staff Roles & Access | `/admin/roles` | `ROLE_MANAGE` | ✅ | ✅ |
| Administration | Audit Logs | `/admin/audit-logs` | `AUDIT_LOG_VIEW` | ✅ | ✅ |

---

## 5. Role Inventory: Implemented vs Proposed Presets

| Profile | Status | Permitted Modules | Key Restricted Actions |
| :--- | :--- | :--- | :--- |
| `SuperAdmin` | **Implemented** | All 38 nav pages (59 perms) | Only role allowed to assign/modify `SuperAdmin` |
| `ProductManager` | **Implemented** | Dashboard, Catalog (Products, Categories, Varieties, Collections, Reviews), Reports | No `PRODUCT_DELETE`, `INVENTORY_ADJUST`, `ORDER_*`, `PAYMENT_*`, `STAFF_*`, `ROLE_MANAGE` |
| `InventoryManager` | **Implemented** | Dashboard, Stock Mgmt, Products (view), Reports | No `PRODUCT_UPDATE`/`DELETE`, `ORDER_*`, `PAYMENT_*`, `STAFF_*` |
| `OrderManager` | **Implemented** | Dashboard, Orders, Customers (view) | No `ORDER_CANCEL`, `PAYMENT_REFUND_EXECUTE`, `STORE_SETTINGS_EDIT`, `ROLE_MANAGE` |
| `FinanceManager` | **Implemented** | Dashboard, Payments, Reports incl. Financial P&L, GST Export | No `PRODUCT_*`, `INVENTORY_ADJUST`, `STAFF_*`, `ROLE_MANAGE` |
| `MarketingManager` | **Implemented** | Dashboard, Marketing Hub, Coupons, Campaigns, Banners, CMS, Reports | No `ORDER_*`, `PAYMENT_*`, `INVENTORY_ADJUST`, `STAFF_*` |
| `ProcurementManager` | **Implemented** | Dashboard, Procurement (Vendors, POs, GRN, Invoices, Supplier Payments, Vendor Returns), Inventory (view), Reports | No `ORDER_*`, `PAYMENT_REFUND_EXECUTE`, `STORE_SETTINGS_EDIT`, `ROLE_MANAGE` |
| `CustomerSupport` | **Implemented** | Dashboard, Customers, Orders (view), Returns/Exchanges, Reviews | No `ORDER_CANCEL`/`DISPATCH`, `PAYMENT_REFUND_EXECUTE`, `PRODUCT_*`, `STAFF_*` |
| `Analyst` | **Implemented** | Dashboard, Reports (excl. P&L), View-only Products/Inventory/Orders/Customers | No `FINANCE_REPORT_VIEW`, `PNL_VIEW`, `GST_EXPORT`, or any write/delete/refund perms |
| Store Administrator | **Proposed Preset** | Operational views + limited `STORE_SETTINGS_VIEW` | Exclude `ROLE_MANAGE`, `STAFF_UPDATE_ROLE` (SuperAdmin-only), `PAYMENT_REFUND_EXECUTE` |
| `Admin` / `Manager` / `Staff` | **Legacy DB CHECK only** | Not in TS `StaffRole` union or `ALL_ROLES_CATALOG` | Avoid assigning; use one of the 9 implemented roles above |

> No user's role or permissions were modified in Supabase during this audit.
