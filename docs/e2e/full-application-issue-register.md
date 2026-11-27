# ATELIER WOMEN — Consolidated Full-Application Issue Register

> **Audit Scope**: Admin Dashboard (21 Modules) + Customer Storefront + Razorpay Payment Lifecycle  
> **Total Issues Identified & Remediated**: 4  
> **Schema Migration Blockers Documented**: 1 (Pending User Approval)

---

## 1. Remediated Issues Register

### ISSUE-01: Razorpay Test Orders Blocked by Hardcoded Key Filter
- **Severity**: Critical (P0)
- **Component**: `src/features/checkout/actions/checkout-actions.ts`
- **Root Cause**: Condition `!keyId.includes('test_U1bLRPRLXX9NpL')` prevented real Razorpay order creation for the user's valid test credentials, forcing generation of unverified local references (`order_RZP_...`) which Razorpay Checkout JS rejected with 400 Bad Request.
- **Fix Applied**: Removed the hardcoded filter. Live Razorpay order API now executes for all valid keys.
- **Status**: **RESOLVED & VERIFIED IN CHROME**.

### ISSUE-02: Checkout Button Stuck in "Awaiting Payment…" on Modal Dismiss
- **Severity**: High (P1)
- **Component**: `src/app/(store)/checkout/CheckoutClientView.tsx`
- **Root Cause**: Closure capture on `flowState` inside `modal.ondismiss`, plus missing `rzp.on('payment.failed')` handler and missing manual cancellation fallback.
- **Fix Applied**: Introduced mutable `flowStateRef`, wired `rzp.on('payment.failed')`, and added an inline "Cancel Payment & Return to Cart" recovery control.
- **Status**: **RESOLVED & VERIFIED IN CHROME**.

### ISSUE-03: Premature /checkout Redirect to /bag on Page Refresh
- **Severity**: High (P1)
- **Component**: `src/app/(store)/checkout/CheckoutClientView.tsx` & `src/features/cart/context/CartContext.tsx`
- **Root Cause**: `CartContext` set `isLoading = false` during guest cart microtask before `syncAuthCart` fetched remote cart items. `CheckoutClientView` observed `items.length === 0` and immediately redirected to `/bag`.
- **Fix Applied**: `CartContext` keeps `isLoading: true` until auth cart sync completes. `CheckoutClientView` checks `!isCartLoading && !isCartSyncing` before redirecting. Added dedicated `src/app/(store)/checkout/error.tsx` route boundary.
- **Status**: **RESOLVED & VERIFIED IN CHROME**.

### ISSUE-04: Non-Fatal Exception in Vendor Profile Purchase Orders Query
- **Severity**: Medium (P2)
- **Component**: `src/features/admin/services/admin-procurement-service.ts`
- **Root Cause**: `fetchAdminVendorById` queried `purchase_orders` without catching unmigrated schema errors (`PGRST205`).
- **Fix Applied**: Wrapped query in a defensive try/catch block returning `recentOrders: []` when table is absent remotely.
- **Status**: **RESOLVED & VERIFIED**.

---

## 2. Documented Schema Migration Requirement (User Approval Gate)

### SCHEMA-01: Pending Procurement & Extended Tables Migration
- **Tables Needed**: `public.vendors`, `public.purchase_orders`, `public.purchase_order_items`, `public.goods_receipt_notes`, `public.supplier_invoices`, `public.coupons`, `public.campaigns`.
- **Migration File**: `supabase/migrations/20261124000002_consolidated_schema_alignment_corrected.sql`.
- **Governance**: Application UI gracefully displays informative administrative alert banners explaining the missing remote tables without crashing or degrading core storefront operations. Per project rules, migration remains pending user approval.
