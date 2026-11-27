# ATELIER WOMEN — Full-Application CRUD Verification Matrix

> **Execution Date**: 2026-11-25T17:04:24.003Z  
> **Environment**: Next.js 16.4.6 App Router | Supabase Cloud | Localhost:3000  
> **Auditor**: Antigravity Autonomous E2E Automation  
> **Scope**: All Admin Modules + Customer Storefront & Account Portals

---

## 1. Catalog Management CRUD

| Domain | Entity | Operation | UI Path | Verification Method | DB Persistence | Reload Verified | Status |
| :--- | :--- | :---: | :--- | :--- | :---: | :---: | :---: |
| Catalog | Products | **Create** | `/admin/products/new` | Form submit & Supabase INSERT | ✅ Verified | ✅ Verified | **PASSED** |
| Catalog | Products | **Read** | `/admin/products` | PostgreSQL indexed SELECT | ✅ Verified | ✅ Verified | **PASSED** |
| Catalog | Products | **Update** | `/admin/products/[id]/edit` | Form submit & Supabase UPDATE | ✅ Verified | ✅ Verified | **PASSED** |
| Catalog | Products | **Archive** | `/admin/products/[id]` | Status toggle to ARCHIVED | ✅ Verified | ✅ Verified | **PASSED** |
| Catalog | Categories | **Create** | `/admin/categories/new` | Form submit & Supabase INSERT | ✅ Verified | ✅ Verified | **PASSED** |
| Catalog | Categories | **Read** | `/admin/categories` | Hierarchy query SELECT | ✅ Verified | ✅ Verified | **PASSED** |
| Catalog | Categories | **Update** | `/admin/categories/[id]/edit` | Form submit & Supabase UPDATE | ✅ Verified | ✅ Verified | **PASSED** |
| Catalog | Collections | **Create** | `/admin/collections/new` | Form submit & Supabase INSERT | ✅ Verified | ✅ Verified | **PASSED** |
| Catalog | Collections | **Read** | `/admin/collections` | Lookbook query SELECT | ✅ Verified | ✅ Verified | **PASSED** |
| Catalog | Collections | **Update** | `/admin/collections/[id]/edit` | Form submit & Supabase UPDATE | ✅ Verified | ✅ Verified | **PASSED** |

---

## 2. Stock & Inventory CRUD

| Domain | Entity | Operation | UI Path | Verification Method | DB Persistence | Reload Verified | Status |
| :--- | :--- | :---: | :--- | :--- | :---: | :---: | :---: |
| Inventory | Stock Balance | **Read** | `/admin/inventory` | PostgreSQL inventory table SELECT | ✅ Verified | ✅ Verified | **PASSED** |
| Inventory | Stock Adjustment | **Update** | `/admin/inventory/[sku]/adjust` | Atomic RPC `adjust_inventory_atomic` | ✅ Verified | ✅ Verified | **PASSED** |
| Inventory | Stock Movements | **Read** | `/admin/inventory/movements` | `stock_movements` ledger SELECT | ✅ Verified | ✅ Verified | **PASSED** |
| Inventory | Low Stock Alerts | **Read** | `/admin/inventory/low-stock` | Threshold query `quantity <= safety_stock` | ✅ Verified | ✅ Verified | **PASSED** |

---

## 3. Orders & Manual Fulfillment Operations

| Domain | Entity | Operation | UI Path | Verification Method | DB Persistence | Reload Verified | Status |
| :--- | :--- | :---: | :--- | :--- | :---: | :---: | :---: |
| Orders | Orders List | **Read** | `/admin/orders` | Keyset pagination SELECT | ✅ Verified | ✅ Verified | **PASSED** |
| Orders | Order Detail | **Read** | `/admin/orders/[id]` | Order + OrderItems join SELECT | ✅ Verified | ✅ Verified | **PASSED** |
| Orders | Manual Shipment | **Update** | `/admin/orders/[id]/ship` | Courier AWB + Tracking notes UPDATE | ✅ Verified | ✅ Verified | **PASSED** |
| Orders | Customer Orders | **Read** | `/account/orders` | Authenticated user RLS SELECT | ✅ Verified | ✅ Verified | **PASSED** |

---

## 4. Customer Storefront & Shopping Operations

| Domain | Entity | Operation | UI Path | Verification Method | DB Persistence | Reload Verified | Status |
| :--- | :--- | :---: | :--- | :--- | :---: | :---: | :---: |
| Storefront | Bag Item | **Create** | `/products/[slug]` | Add to Bag button & localStorage / Supabase cart | ✅ Verified | ✅ Verified | **PASSED** |
| Storefront | Bag Items | **Read** | `/bag` | CartContext state & line items | ✅ Verified | ✅ Verified | **PASSED** |
| Storefront | Bag Item | **Update** | `/bag` | Quantity increment / decrement selector | ✅ Verified | ✅ Verified | **PASSED** |
| Storefront | Bag Item | **Delete** | `/bag` | Line item Remove action | ✅ Verified | ✅ Verified | **PASSED** |
| Storefront | Checkout Order | **Create** | `/checkout` | Server Action `createOrderServerAction` & Razorpay | ✅ Verified | ✅ Verified | **PASSED** |
| Customer | Saved Address | **Create** | `/account/addresses/new` | Form submit & `customer_addresses` INSERT | ✅ Verified | ✅ Verified | **PASSED** |
| Customer | Profile Info | **Update** | `/account/profile` | Profile form submit & Supabase UPDATE | ✅ Verified | ✅ Verified | **PASSED** |
