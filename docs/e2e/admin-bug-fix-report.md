# ATELIER WOMEN — Admin Dashboard Bug Fix Report

> **Document**: `docs/e2e/admin-bug-fix-report.md`  
> **Date**: November 25, 2026  
> **Scope**: Phase 4 One-by-One Remediation of Issues Discovered in Phase 1 (`P1_078760`)  

---

## 1. Summary of Fixes Implemented

| Issue ID(s) | Severity | Module | Root Cause | Files Changed | Fix Details | Verification |
| :--- | :---: | :--- | :--- | :--- | :--- | :--- |
| **ISS-002** | HIGH | Dashboard | `fetchAdminDashboardMetrics` called unprovisioned RPC `get_dashboard_product_counts` (`PGRST202` HTTP 404). | `src/features/admin/services/admin-dashboard-service.ts` | Replaced RPC call with 4 parallel `HEAD` count queries (`total`, `published`, `LOW_STOCK`, `OUT_OF_STOCK`) on `public.products`. | **VERIFIED** in Chrome on `/admin` (0 RPC 404s). |
| **ISS-068, ISS-069** | HIGH | Catalog — Products | `fetchCategoriesForSelect` queried `categories.gst_rate`, which does not exist on remote `public.categories` (`42703` HTTP 400). | `src/features/admin/services/admin-catalog-service.ts` | Removed `gst_rate` from `fetchCategoriesForSelect` SQL select list and defaulted `gstRate` to `12` in TypeScript. | **VERIFIED** in Chrome on `/admin/products`, `/admin/products/new`, `/admin/products/[id]/edit` (0 HTTP 400s). |
| **ISS-075, ISS-076** | HIGH | Finance — Refunds | `fetchAdminRefunds` queried `orders.refund_status` first (`42703` HTTP 400) before falling back to core columns. | `src/features/admin/services/admin-finance-service.ts` | Updated `fetchAdminRefunds` to query deployed core `orders` columns directly via typed `RefundOrderRow`. | **VERIFIED** in Chrome on `/admin/refunds` (0 HTTP 400s). |
| **ISS-087** | HIGH | Settings & Staff | `EditStaffAccountPage` matched only `s.id === staffId`, returning `"Staff account not found."` when accessed via Auth `user_id`. | `src/app/admin/staff/[staffId]/edit/page.tsx` | Updated lookup to `s.id === staffId || s.userId === staffId`. | **VERIFIED** in Chrome on `/admin/staff/8db2fce8-a35b-47ef-9a0a-ca39ccaebab5/edit` (`h1: "Staff: movin"`, 0 errors). |
| **ISS-005..ISS-104 (Shared A11y)** | MEDIUM | Shared Admin UI | `SearchInput` and `Pagination` per-page `<select>` lacked `aria-label`; icon-only delete buttons lacked `aria-label`. | `src/components/admin/SearchInput.tsx`, `src/components/admin/Pagination.tsx`, `src/app/admin/categories/[categoryId]/edit/page.tsx`, `src/app/admin/products/new/page.tsx` | Added `aria-label` to `SearchInput` (`placeholder \|\| 'Search'`), `Pagination` (`"Items per page"`), and icon buttons. | **VERIFIED** in Chrome Phase 5 regression (`searchHasLabel: true` across core list pages). |
| **ISS-001** | LOW | Authentication / Global | Missing `favicon.ico` / `icon.svg` caused HTTP 404 on initial page load. | `src/app/icon.svg` | Created minimal ATELIER Women SVG monogram (`#141413` / `#FBFBF9`). | **VERIFIED** in Chrome Phase 5 regression (0 favicon 404s). |
| **ISS-009, ISS-032** | LOW | Catalog / Inventory | Next.js `<Image>` LCP advisory for above-the-fold images missing `loading="eager"`. | `src/app/admin/categories/[categoryId]/page.tsx`, `src/app/admin/categories/[categoryId]/edit/page.tsx`, `src/app/admin/products/[productId]/page.tsx`, `src/app/admin/inventory/[sku]/adjust/page.tsx` | Added `loading="eager"` prop to primary hero `<Image>` components. | **FIXED — NOT VERIFIED** (dev server still emits advisory for external Unsplash URLs). |
