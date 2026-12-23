# Tax Invoice PDF Regression Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Date:** 2026-12-23

---

## Automated Verification

- Added [tax-invoice-fixes.test.mjs](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/_shared/tax-invoice-fixes.test.mjs) confirming:
  - Both `TaxInvoiceDocument.tsx` and `download-invoice-pdf/index.ts` reconcile gross unit price (`2 × ₹3,354 − ₹5,818 = ₹890`).
  - Explicit `Balance Due` rendered on both outputs.
  - Generic empty `'Authorized Signatory'` placeholder removed from both outputs.
- Historical paid orders, Razorpay payments, and issued invoices remain immutable and untouched.
