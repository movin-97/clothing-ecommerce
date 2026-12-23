# Supabase RLS, RPC & Storage Verification Report — Elavin Fashion Hub

**Date:** 2026-12-23
**Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`, `production`)

## 1. Critical RLS Policies Verified Live (`pg_policies`)
- **`public.staff_roles`**: `staff_roles_select`, `staff_roles_insert_super_admin`, `staff_roles_update_super_admin`, `staff_roles_delete_super_admin` (SuperAdmin-only writes; self-read for staff).
- **`public.store_settings`**: `store_settings_select_public_keys`, `store_settings_staff_select`, `store_settings_insert_authorized`, `store_settings_update_authorized`, `store_settings_delete_super_admin`, `store_settings_manage_super_admin`.
  - Confirmed keys present: `general`, `shipping`, `tax`.
- **`public.stock_movements`**: `stock_movements_select_staff`, `stock_movements_insert_inventory_staff`, `service_role_stock_movements` (plus existing staff read/insert policies).
- **`public.profiles`**: `profiles_insert_own`, `profiles_select_own_or_staff`, `profiles_update_own`, `profiles_update_own_or_authorized_staff`, `profiles_delete_super_admin`.

## 2. Live SQL Functions & RPCs Verified (`SECURITY DEFINER`)
- `public.is_staff()` / `public.is_staff(uuid)`
- `public.is_super_admin()` / `public.is_super_admin(uuid)`
- `public.has_role(text)` / `public.has_role(text, uuid)` / `public.has_role(uuid, text)`
- `public.has_permission(text)` / `public.has_permission(text, uuid)` / `public.has_permission(uuid, text)`
- `public.get_dashboard_product_counts()`
- `public.next_invoice_number()`
- `public.claim_guest_order_atomic(uuid, uuid, uuid)`
- `public.reserve_razorpay_refund(uuid, uuid, uuid, text, text, bigint, uuid, text)`

## 3. Storage Buckets Verified Live (`storage.buckets`)
| Bucket | Public | Size Limit | Allowed MIME Types |
| :--- | :---: | :---: | :--- |
| `brand-assets` | `true` | 5 MB | `image/png`, `image/webp` (SVG blocked) |
| `product-media` | `true` | 10 MB | `image/jpeg`, `image/png`, `image/webp`, `image/avif` |
| `invoices` | `false` | default | private |
| `return-proofs` | `false` | default | private |
| `supplier-invoices` | `false` | 10 MB | `application/pdf`, `image/jpeg`, `image/png`, `image/webp` |
| `system-exports` | `false` | 25 MB | `application/pdf`, `text/csv`, `application/json` |
| `user-uploads` | `false` | 8 MB | `image/jpeg`, `image/png`, `image/webp` |
