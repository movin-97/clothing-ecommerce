# ATELIER WOMEN — Admin Fallback Layer & Missing Database Dependencies Report

> **Project**: ATELIER Women — Enterprise Own-Brand Luxury E-Commerce Platform  
> **Environment**: Next.js 16 App Router + Supabase Cloud (`oiagnrfirvhvvjzlnvbo`)  
> **Purpose**: Forensic audit of defensive fallback logic across administrative services  
> **Date**: November 24, 2026  

---

## 1. Executive Summary

To prevent full-application crashes (`500 Internal Server Error`, uncaught PostgREST exceptions) while operating against a database that only contains Migrations 1 and 2, several administrative services were equipped with defensive error guards (`PGRST205: table not found in schema cache`, `42703: undefined column`).

While this defensive layer successfully protects the application from crashing, **it must not be confused with functional live Supabase persistence**.

This report documents every administrative service utilizing fallback behavior, detailing exactly what operations are currently **disabled, simulated, or persisted**, and what schema additions are required to achieve full production connectivity.

---

## 2. Service-by-Service Fallback Audit

### 2.1 Procurement & Supply Chain Service
- **Source File**: `src/features/admin/services/admin-procurement-service.ts`
- **Missing Database Tables**:
  - `public.vendors`
  - `public.purchase_orders` & `public.purchase_order_items`
  - `public.goods_receipts` & `public.goods_receipt_items`
  - `public.supplier_invoices`
  - `public.supplier_payments`
  - `public.vendor_returns`
- **Actual Fallback Behavior**:
  - `fetchAdminVendors()`: Catches `PGRST205` / `42P01` and returns `[]`.
  - `fetchAdminPurchaseOrders()`: Catches error and returns `{ orders: [], totalCount: 0, kpis: { totalOrders: 0, totalValue: 0, pendingDelivery: 0, draftCount: 0 } }`.
  - `fetchAdminGoodsReceipts()`: Returns `[]`.
  - `fetchAdminSupplierInvoices()`: Returns `{ invoices: [], totalCount: 0, kpis: { ... } }`.
  - `fetchAdminSupplierPayments()`: Returns `{ payments: [], totalCount: 0, totalDisbursed: 0 }`.
  - `fetchAdminVendorReturns()`: Returns `{ returns: [], totalCount: 0 }`.
- **CRUD Operational Status**:
  - **READ**: **SIMULATED EMPTY STATE** (Zero records returned from Supabase).
  - **CREATE**: **BLOCKED** (Form submission attempts to insert into non-existent table and fails with `PGRST205`).
  - **UPDATE**: **BLOCKED** (Cannot update non-existent records).
  - **DELETE**: **BLOCKED** (Cannot delete non-existent records).
- **Required Remediation**: Apply Section 4 of Migration `20261124000001_consolidated_schema_alignment.sql` with appropriate RLS policies.

---

### 2.2 Marketing & CMS Service
- **Source File**: `src/features/admin/services/admin-marketing-service.ts`
- **Missing Database Tables**:
  - `public.coupons` & `public.order_coupon_redemptions`
  - `public.campaigns`
  - `public.banners`
- **Actual Fallback Behavior**:
  - `fetchAdminCoupons()`: Catches error and returns `{ coupons: [], totalCount: 0, kpis: { totalCoupons: 0, activeCoupons: 0, totalRedemptions: 0, totalDiscountGiven: 0 } }`.
  - `fetchAdminCampaigns()`: Catches error and returns `{ campaigns: [], totalCount: 0, kpis: { totalCampaigns: 0, activeCampaigns: 0, upcomingCampaigns: 0, totalRevenue: 0 } }`.
  - `fetchAdminBanners()`: Catches error and returns `{ banners: [], totalCount: 0, kpis: { totalBanners: 0, activeBanners: 0, scheduledBanners: 0, totalClicks: 0 } }`.
- **CRUD Operational Status**:
  - **READ**: **SIMULATED EMPTY STATE** (Zero records returned from Supabase).
  - **CREATE**: **BLOCKED** (Coupon, campaign, and banner creation forms fail on submit with `PGRST205`).
  - **UPDATE**: **BLOCKED** (Status toggles and edits fail).
  - **DELETE**: **BLOCKED** (Cannot delete records).
- **Required Remediation**: Apply Section 5 of Migration `20261124000001_consolidated_schema_alignment.sql` with public read policies for active items.

---

### 2.3 Returns & Customer Service
- **Source File**: `src/features/admin/services/admin-return-service.ts`
- **Missing Database Tables**:
  - `public.order_requests`
- **Actual Fallback Behavior**:
  - `fetchAdminReturns()`: Catches `PGRST205` / `42P01` and returns `{ returns: [], totalCount: 0, kpis: { totalRequests: 0, pendingReturns: 0, pendingExchanges: 0, completedReturns: 0, totalRefundedAmount: 0 } }`.
  - `fetchAdminExchanges()`: Returns `[]`.
- **CRUD Operational Status**:
  - **READ**: **SIMULATED EMPTY STATE**.
  - **UPDATE**: **BLOCKED** (Staff cannot change return statuses or approve QC inspections).
- **Required Remediation**: Apply Section 3 of Migration `20261124000001_consolidated_schema_alignment.sql`.

---

### 2.4 Inventory Stock Movements Service
- **Source File**: `src/features/admin/services/admin-inventory-service.ts`
- **Missing Database Tables**:
  - `public.stock_movements`
- **Actual Fallback Behavior**:
  - `fetchStockMovements()`: Catches error and returns `{ movements: [], totalCount: 0, page: 1, pageSize: 20, totalPages: 1 }`.
- **CRUD Operational Status**:
  - **READ Movements Ledger**: **SIMULATED EMPTY STATE**.
  - **Stock Adjustments (`recordStockAdjustment`)**: **PARTIALLY PERSISTING** (Stock count updates *directly in `public.inventory`* succeed and persist! However, the companion audit row in `stock_movements` is dropped or fails silently).
- **Required Remediation**: Apply `CREATE TABLE public.stock_movements` from Section 4.

---

### 2.5 Store Settings Service
- **Source File**: `src/features/admin/services/admin-settings-service.ts`
- **Missing Database Tables**:
  - `public.store_settings`
- **Actual Fallback Behavior**:
  - `fetchStoreSettings(key)`: Returns hardcoded in-memory configuration defaults (`currency: 'INR'`, `freeShippingThreshold: 5000`, `gstTierThreshold: 1000`).
  - `updateStoreSettings(key, value)`: Attempts upsert into `store_settings`; fails with `PGRST205`.
- **CRUD Operational Status**:
  - **READ**: **STATIC IN-MEMORY FALLBACK**.
  - **UPDATE**: **BLOCKED** (Settings changes do not persist across reloads).
- **Required Remediation**: Apply `CREATE TABLE public.store_settings` from Section 5.

---

### 2.6 Order Fulfillment & Dispatch
- **Source File**: `src/features/admin/services/admin-order-service.ts`
- **Missing Columns on `public.orders`**:
  - `courier_name`, `tracking_number`, `tracking_url`, `estimated_delivery_at`, `dispatched_at`, `delivered_at`
- **Actual Fallback Behavior**:
  - `fetchAdminOrders()` and `fetchAdminOrderById()` query the core 18 deployed columns and synthesize `trackingNumber = null`.
  - `recordManualDispatch()`: Attempts `UPDATE orders SET courier_name = ..., tracking_number = ...`. Fails with PostgreSQL error `42703 (column does not exist)`.
- **CRUD Operational Status**:
  - **READ Orders Queue**: **PERSISTING & FULLY FUNCTIONAL**.
  - **UPDATE Dispatch / AWB**: **BLOCKED** until columns are added.
- **Required Remediation**: Apply Section 1 of Migration `20261124000001_consolidated_schema_alignment.sql`.

---

### 2.7 Financial Operations & Refunds
- **Source File**: `src/features/admin/services/admin-finance-service.ts`
- **Missing Columns on `public.orders`**:
  - `refund_status`, `refund_amount`, `refund_notes`, `order_number`
- **Actual Fallback Behavior**:
  - `fetchAdminPayments()`: Uses core deployed columns; derives `orderNumber` as `ORD-${id.slice(0, 8).toUpperCase()}`. **PERSISTING & FUNCTIONAL**.
  - `fetchAdminRefunds()`: Queries core columns; derives refund status from `payment_status = 'REFUNDED'`.
  - `processAdminRefund()`: Can update `payment_status` to `'REFUNDED'`, but cannot record granular `refund_amount` or `refund_notes`.
- **CRUD Operational Status**:
  - **READ Payments & Refunds**: **PERSISTING & FUNCTIONAL** (using core columns).
  - **UPDATE Granular Refund Details**: **PARTIALLY BLOCKED**.
- **Required Remediation**: Apply Section 1 of Migration `20261124000001_consolidated_schema_alignment.sql`.

---

## 3. Fully Deployed & Live Persisting Services (Zero Fallbacks)

The following services operate with **100% native PostgreSQL persistence** against currently deployed tables:
- **`AdminCatalogService` (`products`, `categories`, `collections`)**: Full Create, Read, Update, and Delete operations actively persist in Supabase.
- **`AdminInventoryService` (`inventory`)**: Stock balances, SKU lookups, and stock adjustments actively persist in Supabase.
- **`AdminCustomerService` (`profiles`, `user_addresses`)**: Customer directory, address records, and customer orders actively persist in Supabase.
- **`AdminSettingsService` (`staff_roles`, `audit_logs`)**: Staff directory, role assignments, active status flags, and audit logs actively persist in Supabase.
- **Storefront Cart & Orders (`carts`, `cart_items`, `orders`)**: Checkout order generation and stock reservations actively persist in Supabase.
