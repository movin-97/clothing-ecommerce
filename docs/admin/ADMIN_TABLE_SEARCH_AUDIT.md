# Admin Table Search & Pagination Audit

**Project:** Elavin Fashion Hub / ATELIER Women  
**Date:** 2026-12-23

---

## 1. Discovered Admin `DataTable` Pages (22 Routes)

- `/admin` (dashboard overview)
- `/admin/products` — `admin-catalog-service.ts` (`products`)
- `/admin/categories`, `/admin/categories/[categoryId]` — `admin-catalog-service.ts` (`categories`)
- `/admin/collections`, `/admin/collections/[collectionId]` — `admin-catalog-service.ts` (`collections`)
- `/admin/varieties` — `admin-catalog-service.ts` (`varieties`)
- `/admin/orders` — `admin-order-service.ts` (`orders`)
- `/admin/customers` — `admin-customer-service.ts` (`profiles`)
- `/admin/inventory` — `admin-inventory-service.ts` (`inventory` joined `products`)
- `/admin/inventory/low-stock` — `admin-inventory-service.ts` (`inventory` joined `products`)
- `/admin/inventory/movements` — `admin-inventory-service.ts` (`stock_movements`)
- `/admin/payments` — `admin-finance-service.ts`
- `/admin/marketing/banners`, `/admin/marketing/campaigns`, `/admin/marketing/coupons` — `admin-marketing-service.ts`
- `/admin/procurement/goods-receipts`, `/admin/procurement/purchase-orders`, `/admin/procurement/vendors` — `admin-procurement-service.ts`
- `/admin/supplier-invoices`, `/admin/supplier-payments`, `/admin/vendor-returns` — `admin-procurement-service.ts`

Shared UI primitives: `src/components/admin/SearchInput.tsx` (300ms debounce, clear button, accessible `aria-label`) and `src/components/admin/Pagination.tsx` (clamped page navigation, page-size selector, total count display).

## 2. Key Defects Found

1. **Inventory search** only queried `sku` — missed product name, size, category, price, quantity, and stock status labels.
2. **Inventory stock filter** (`OUT_OF_STOCK` / `LOW_STOCK` / `IN_STOCK`) ran **client-side on only the current page**, missing out-of-stock records on other pages.
3. **Inventory summary counts** (`lowStockItemsCount`, `outOfStockItemsCount`, `totalVaultUnits`, `totalVaultValuation`) were summed from **only the current page**, not the full vault.
4. **Inventory pagination** lacked deterministic secondary ordering (`sku ASC, size ASC`) and returned unfiltered `totalCount`.
5. **Products search** only matched `name, sku, slug` — missed `description`, `category_slug`, `collection_slug`, `status`, `stock_status`, numeric price/stock, and UUID.
6. **Orders search** missed `guest_contact_phone`, `razorpay_payment_id`, `courier_name`, `tracking_number`, `order_status`, `payment_status`, and nested `delivery_address` (`name`, `phone`, `city`, `state`, `pincode`).
7. **Customers search** missed `account_status`, UUID `id`, and PostgREST `.or()` special-character sanitization.
