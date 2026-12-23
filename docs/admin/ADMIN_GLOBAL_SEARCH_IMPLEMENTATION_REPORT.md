# Admin Global Search Implementation Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Date:** 2026-12-23

---

## 1. Centralized Search Architecture

Created [admin-table-search.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/utils/admin-table-search.ts) as the shared utility layer:

- `sanitizePostgrestTerm()` — strips PostgREST filter delimiters so search input cannot break `.or()` syntax.
- `tokenizeSearchTerms()` — deduplicated, lowercase multi-word tokens (max 6).
- `buildPostgrestOrClause()` — safe multi-field ILIKE OR builder.
- `matchesAllSearchTerms()` — order-independent multi-word AND matching across strings, numbers, dates, and nested objects while excluding sensitive keys (`password`, `secret`, `token`, `hash`, `signature`, `key`).
- `classifyStockStatus()` — canonical `OUT_OF_STOCK` / `LOW_STOCK` / `IN_STOCK` classifier (`<= 0` including negative → `OUT_OF_STOCK`).
- `normalizePagination()` — safe page clamping and range math.
- `stockStatusSearchLabel()` — enables searching `"out of stock"`, `"low stock"`, `"in stock"`, `"0"`, etc.

## 2. Upgraded Admin Services

| Service | Searchable Fields Added |
| :--- | :--- |
| [admin-inventory-service.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/services/admin-inventory-service.ts) | `sku`, `size`, `productName`, `productSlug`, `categorySlug`, `basePrice`, `availableStock`, `reservedStock`, `safetyStock`, `stockStatus` + human labels, `updatedAt` (full-vault before pagination). |
| [admin-catalog-service.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/services/admin-catalog-service.ts) | `name`, `sku`, `slug`, `description`, `category_slug`, `collection_slug`, `status`, `stock_status`, numeric `base_price`/`total_stock`, UUID `id` (multi-word tokenized). |
| [admin-order-service.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/services/admin-order-service.ts) | `order_number`, `id`, `guest_contact_email`, `guest_contact_phone`, `razorpay_order_id`, `razorpay_payment_id`, `checkout_session_id`, `courier_name`, `tracking_number`, `order_status`, `payment_status`, `estimated_total`, and nested `delivery_address->>{name,phone,city,state,pincode}`. |
| [admin-customer-service.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/services/admin-customer-service.ts) | `display_name`, `email`, `phone_number`, `account_status`, UUID `id` (multi-word tokenized). |
