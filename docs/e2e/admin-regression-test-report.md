# ATELIER WOMEN — Admin Dashboard Regression Test Report

> **Document**: `docs/e2e/admin-regression-test-report.md`  
> **Date**: November 25, 2026  
> **Telemetry Source**: [docs/e2e/admin-regression-results.json](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/docs/e2e/admin-regression-results.json)  

---

## 1. Static Quality Gates (Post-Fix)

| Check | Command | Exit Code | Result |
| :--- | :--- | :---: | :--- |
| **TypeScript Compiler** | `pnpm run typecheck` (`tsc --noEmit`) | `0` | **PASSED** (0 errors) |
| **ESLint** | `pnpm run lint` (`eslint .`) | `0` | **PASSED** (0 errors, 0 warnings) |

---

## 2. Live Chrome Browser Regression Results (26 Core & Remediated Routes)

Executed via `node scripts/phase5-regression-suite.mjs` against `http://localhost:3000` with authenticated SuperAdmin session (`movin@gmail.com`):

| Route | Page Heading (`h1`) | UI Alerts | Search Labeled | Console / Network Events | Regression Status |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `/admin` | Operations Cockpit | 0 | N/A | 0 | **PASSED** (RPC 404 eliminated) |
| `/admin/analytics` | Executive BI Analytics Cockpit | 0 | N/A | 3 (`order_requests`/`order_returns` 404) | **PASSED (Known Blocked Tables)** |
| `/admin/audit-logs` | Security & Operations Audit Trail | 0 | false (custom input) | 0 | **PASSED** |
| `/admin/categories` | Apparel Categories | 0 | true | 0 | **PASSED** |
| `/admin/categories/[categoryId]` | [ATELIER_TEST_2026_834513] Chanderi & Mulberry Silks | 0 | N/A | 1 (LCP dev warning) | **PASSED** |
| `/admin/categories/[categoryId]/edit` | Edit Category: [ATELIER_TEST_2026_834513] ... | 0 | N/A | 0 | **PASSED** |
| `/admin/categories/new` | Create New Category | 0 | N/A | 0 | **PASSED** |
| `/admin/collections` | Seasonal Collections & Lookbooks | 0 | true | 0 | **PASSED** |
| `/admin/collections/new` | Create Seasonal Lookbook | 0 | N/A | 0 | **PASSED** |
| `/admin/customers` | Patron Relations & Client Directory | 0 | true | 0 | **PASSED** |
| `/admin/inventory` | Inventory Vault & Stock Balances | 0 | true | 0 | **PASSED** |
| `/admin/inventory/[sku]/adjust` | Stock Adjustment: SKU-AW-MSA-834513 | 0 | N/A | 2 (`stock_movements` 404) | **PASSED (Known Blocked Table)** |
| `/admin/inventory/adjustments` | Stock Adjustment Portal | 0 | true | 0 | **PASSED** |
| `/admin/inventory/low-stock` | Low Stock & Depletion Alerts | 0 | true | 0 | **PASSED** |
| `/admin/orders` | Sales Operations & Fulfillment | 0 | true | 0 | **PASSED** |
| `/admin/orders/[id]` | ORD-7458101D | 0 | N/A | 2 (`order_status_history` 404) | **PASSED (Known Blocked Table)** |
| `/admin/payments` | Payments & Settlements | 0 | true | 0 | **PASSED** |
| `/admin/products` | Product Vault & Catalog | 0 | true | 0 | **PASSED** (`gst_rate` 400 eliminated) |
| `/admin/products/[productId]` | [ATELIER_TEST_2026_834513] Mulberry Silk Asymmetric Tunic | 0 | N/A | 1 (LCP dev warning) | **PASSED** |
| `/admin/products/[productId]/edit` | Edit Garment: [ATELIER_TEST_2026_834513] ... | 0 | N/A | 1 (LCP dev warning) | **PASSED** (`gst_rate` 400 eliminated) |
| `/admin/products/new` | Register New Luxury Garment | 0 | N/A | 0 | **PASSED** (`gst_rate` 400 eliminated) |
| `/admin/refunds` | Customer Refunds & Reversals | 0 | true | 2 (`order_requests` 404) | **PASSED** (`refund_status` 400 eliminated) |
| `/admin/roles` | Enterprise Roles & Privileges Matrix | 0 | N/A | 0 | **PASSED** |
| `/admin/settings` | Administrative Store Settings | 0 | N/A | 0 | **PASSED** |
| `/admin/staff` | Staff Accounts Directory & Privileges | 0 | false (custom input) | 0 | **PASSED** |
| `/admin/staff/[staffId]/edit` | Staff: movin | 0 | N/A | 0 | **PASSED** (`Account Not Found` fixed) |

---

## 3. 9-Viewport Responsive Regression Results (`/admin`)

| Viewport | Horizontal Overflow (`scrollWidth > innerWidth`) | Status |
| :---: | :---: | :---: |
| `320x568` | `false` | **PASSED** |
| `375x667` | `false` | **PASSED** |
| `390x844` | `false` | **PASSED** |
| `430x932` | `false` | **PASSED** |
| `768x1024` | `false` | **PASSED** |
| `1024x768` | `false` | **PASSED** |
| `1280x800` | `false` | **PASSED** |
| `1440x900` | `false` | **PASSED** |
| `1920x1080` | `false` | **PASSED** |

---

## 4. Regression Screenshots Captured

Saved in `docs/e2e/screenshots/phase5/`:
- `reg_admin.png`
- `reg_admin_products.png`
- `reg_admin_refunds.png`
- `reg_admin_staff_8db2fce8_a35b_47ef_9a0a_ca39ccaebab5_edit.png`
