# Tax Invoice Audit & Root Cause Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Supabase Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`)  
**Date:** 2026-12-23

---

## Findings Identified

1. **Misleading Line-Item Unit Price with Discount:** Displayed net discounted `unitPrice` (`₹445`) alongside line `discount` (`-₹5,818`), instead of gross `unitPrice` (`₹3,354`) where `2 × ₹3,354 − ₹5,818 = ₹890`.
2. **Duplicate Tax Total on Interstate IGST:** Rendered both `IGST ₹95.36` and `Total GST ₹95.36` for interstate supply.
3. **Generic Blank Signature Line:** Rendered an empty horizontal line and generic `AUTHORIZED SIGNATORY` placeholder even when no signatory name or signature image was configured.
4. **Long Payment Reference Overflow:** Payment `Reference ID` lacked `break-all` wrapping in HTML preview.
5. **GST Rate Flag (Accountant Review Recommended):** Order snapshot shows HSN `6204` at `12%` IGST on post-discount unit value `₹445`. Under Notification No. 9/2025-Central Tax (Rate) (effective 22 Sep 2025), Chapter 62 apparel up to `₹2,500` per piece is taxed at `5%` combined GST/IGST (above `₹2,500`: `18%`). Existing paid order snapshots are preserved untouched; verify applicable product/category `gst_rate` configuration in Admin Tax Settings with a chartered accountant before issuing new invoices.
