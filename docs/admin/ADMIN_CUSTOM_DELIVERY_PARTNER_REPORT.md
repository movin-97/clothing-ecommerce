# Admin Custom Delivery Partner (`Others`) Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Route:** `/admin/orders/[id]/ship`  
**Date:** 2026-12-22

---

## 1. Schema & Persistence

- Existing `public.orders.courier_name` is plain `TEXT` with no restrictive enum or CHECK constraint — **zero database migration required**.
- All 7 existing predefined delivery partners remain unchanged.
- Added **`Others`** option to the dropdown.
- When **`Others`** is selected:
  - Conditionally displays required input labeled **`Enter Delivery Partner Name`** with placeholder **`e.g. Local Courier, Professional Courier, Regional Delivery Service`**.
  - Trims leading/trailing whitespace and blocks empty or literal `'Others'` values on both client and service layer (`recordManualDispatch`).
  - Saves the **actual custom courier partner name** to `orders.courier_name`.
  - Preserves tracking number, tracking URL, estimated delivery date, dispatch date, and shipping status.

## 2. Edit Mode & Customer-Facing Display

- When reopening an existing dispatched order whose `courier_name` is not in the predefined list, the dropdown automatically selects **`Others`** and populates the custom input with the saved courier name.
- Switching from **`Others`** back to a predefined partner hides the custom input and preserves tracking details.
- Customer-facing order detail and tracking views render `courier_name` directly, so customers always see the real custom delivery partner name — never the literal `'Others'`.

## 3. Files Modified

| File | Change |
| :--- | :--- |
| [ship/page.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/admin/orders/[id]/ship/page.tsx) | Added `Others` option, conditional required custom input, edit-mode auto-detection, validation, and trimmed persistence. |
| [admin-order-service.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/features/admin/services/admin-order-service.ts) | Hardened `recordManualDispatch()` to reject blank or literal `'Others'` courier names. |
