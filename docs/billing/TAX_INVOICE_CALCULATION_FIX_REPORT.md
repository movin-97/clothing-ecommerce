# Tax Invoice Calculation Fix Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Date:** 2026-12-23

---

## Changes Applied (Identical Across Preview & PDF)

- **[TaxInvoiceDocument.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/components/invoice/TaxInvoiceDocument.tsx)** & **[download-invoice-pdf/index.ts](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/download-invoice-pdf/index.ts):**
  - Reconciles `displayUnitPrice`: when `discount > 0` and `|unitPrice * qty - totalAmount| < 0.05`, renders `grossUnitPrice = (totalAmount + discount) / qty` so `Qty × Unit Price − Discount = Line Total` reconciles visually without altering any historical DB snapshot or payment total.
  - Added `whitespace-nowrap` on numeric table columns so values align cleanly without wrapping glitches.
  - Displays `Total GST` **only** on intrastate supplies (`CGST + SGST = Total GST`). Interstate supplies render a single clean `IGST` row (no duplicate row).
  - Displays explicit `Balance Due` (`₹0.00` when fully paid).
  - Wrapped long payment reference IDs with `break-all`.
