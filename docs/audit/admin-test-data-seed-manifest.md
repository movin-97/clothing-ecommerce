# ATELIER WOMEN — Admin Test Data Seed Manifest

> **Test Run ID**: `834513`  
> **Tag Prefix**: `ATELIER_TEST_2026_834513`  
> **Timestamp**: `2026-11-24T14:50:34.514Z`  
> **Database**: Supabase Cloud PostgreSQL 15 (`https://oiagnrfirvhvvjzlnvbo.supabase.co`)  
> **Rollback Command**: `node scripts/seed-realistic-test-data.mjs --cleanup --run-id=834513`

---

## 1. Executive Summary

This manifest documents realistic test entities seeded into the live Supabase PostgreSQL database for ATELIER Women to verify end-to-end data flow between the Customer Storefront and Admin Console (ATELIER Cockpit).

Every record is explicitly tagged with the prefix `ATELIER_TEST_2026_834513` to guarantee total traceability and enable instantaneous zero-downtime rollback without affecting production data.

| Entity Type | Records Seeded | Primary Identifiers | Status |
| :--- | :---: | :--- | :--- |
| **Categories** | 2 | `test-silks-834513`, `test-linens-834513` | ACTIVE |
| **Collections** | 1 | `test-festive-834513` | ACTIVE |
| **Products** | 3 | `SKU-AW-ZCA-834513`, `SKU-AW-MSA-834513`, `SKU-AW-PLT-834513` | PUBLISHED |
| **Inventory Stock** | 13 | Cross-size matrix (XS, S, M, L, XL) | ALLOCATED |
| **Orders** | 3 | CONFIRMED (₹27,440), ALLOCATED (₹18,816), DELIVERED (₹10,640) | PERSISTED |
| **Payment Events** | 3 | `evt_pay_RZP_ATELIER_TEST_2026_834513_*` | CAPTURED |

---

## 2. Seeded Categories & Collections

### Categories
- **[ATELIER_TEST_2026_834513] Chanderi & Mulberry Silks**
  - Slug: `test-silks-834513`
  - Display Order: 90
- **[ATELIER_TEST_2026_834513] Artisan Handloom Linens**
  - Slug: `test-linens-834513`
  - Display Order: 91

### Collections
- **[ATELIER_TEST_2026_834513] Heritage Festive 2026**
  - Slug: `test-festive-834513`
  - Subtitle: Limited artisan capsule collection

---

## 3. Seeded Products & Pricing Matrix

| Product Name | SKU | Category | Base Price | Original Price | GST Rate | Stock |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: |
| **[ATELIER_TEST_2026_834513] Zari Woven Chanderi Anarkali Set** | `SKU-AW-ZCA-834513` | Silks | ₹24,500 | ₹28,000 | 12% | 18 units |
| **[ATELIER_TEST_2026_834513] Mulberry Silk Asymmetric Tunic** | `SKU-AW-MSA-834513` | Silks | ₹16,800 | ₹19,500 | 12% | 12 units |
| **[ATELIER_TEST_2026_834513] Tailored Pure Linen Trouser** | `SKU-AW-PLT-834513` | Linens | ₹9,500 | ₹12,000 | 12% | 15 units |

---

## 4. Seeded Sales Orders (Storefront to Admin Flow)

### Order 1 — Confirmed Order
- **Order ID**: `b33da7b8-3fbd-4fc3-a642-c45b970a91ae`
- **Customer**: Ananya Singhania (Mumbai, Maharashtra)
- **Item**: [ATELIER_TEST_2026_834513] Zari Woven Chanderi Anarkali Set (Size M, Ivory Gold)
- **Subtotal**: ₹24,500
- **GST (12%)**: ₹2,940
- **Total Paid**: ₹27,440
- **Razorpay Order ID**: `order_RZP_ATELIER_TEST_2026_834513_01`
- **Razorpay Payment ID**: `pay_RZP_ATELIER_TEST_2026_834513_01`
- **Order Status**: `CONFIRMED`
- **Payment Status**: `PAID`

### Order 2 — Allocated Fulfillment Order
- **Order ID**: `8878b48d-fcc2-491d-b860-a3edf7d42e31`
- **Customer**: Rhea Kapoor (New Delhi, Delhi)
- **Item**: [ATELIER_TEST_2026_834513] Mulberry Silk Asymmetric Tunic (Size S, Warm Taupe)
- **Subtotal**: ₹16,800
- **GST (12%)**: ₹2,016
- **Total Paid**: ₹18,816
- **Razorpay Order ID**: `order_RZP_ATELIER_TEST_2026_834513_02`
- **Order Status**: `ALLOCATED`
- **Payment Status**: `PAID`

### Order 3 — Delivered Historical Order
- **Order ID**: `7458101d-e760-446e-9a93-aa4b78106da5`
- **Customer**: Tara Sutaria (Bandra Bandstand, Mumbai)
- **Item**: [ATELIER_TEST_2026_834513] Tailored Pure Linen Trouser (Size L, Natural Sand)
- **Subtotal**: ₹9,500
- **GST (12%)**: ₹1,140
- **Total Paid**: ₹10,640
- **Order Status**: `DELIVERED`
- **Payment Status**: `PAID`

---

## 5. Rollback Procedure

To purge this test dataset at any time without impacting production catalog or orders:

```bash
node scripts/seed-realistic-test-data.mjs --cleanup --run-id=834513
```
