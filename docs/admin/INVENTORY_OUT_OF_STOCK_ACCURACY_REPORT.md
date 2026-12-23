# Inventory Out-of-Stock Accuracy Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Route:** `/admin/inventory` & `/admin/inventory/low-stock`  
**Date:** 2026-12-23

---

## Root Causes Fixed

1. **Client-side stock status filter after pagination:** Previously filtered `OUT_OF_STOCK` / `LOW_STOCK` / `IN_STOCK` only inside the current page slice, hiding depleted records on other pages.
2. **Page-scoped summary counts:** Previously summed `lowStockItemsCount`, `outOfStockItemsCount`, `totalVaultUnits`, and `totalVaultValuation` from only the current page instead of the entire inventory vault.
3. **Unfiltered `totalCount`:** Returned raw unfiltered table count even when stock filters were active.
4. **Single-column SKU search:** Missed product name, size, category, quantity, and `"out of stock"` / `"low stock"` queries.
5. **Stock status threshold edge case:** Standardized via `classifyStockStatus(availableStock, safetyStock)`:
   - `availableStock <= 0` (including negative values) → **`OUT_OF_STOCK`**
   - `availableStock > 0 && availableStock <= effectiveThreshold` (`safetyStock > 0 ? safetyStock : 5`) → **`LOW_STOCK`**
   - otherwise → **`IN_STOCK`**
   - Valuation uses `Math.max(0, available) * basePrice` so negative stock never subtracts from vault value.
6. **Non-deterministic ordering:** Added `.order('size', { ascending: true })` secondary sort after `sku ASC`.
