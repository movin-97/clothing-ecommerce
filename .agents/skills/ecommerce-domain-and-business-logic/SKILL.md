---
name: ecommerce-domain-and-business-logic
description: >-
  Governs business rules, SKU generation, pricing logic, stock calculations,
  tax calculations (GST), and domain entities for ATELIER Women. Use when working on
  product models, variant definitions, order calculations, discount engines, or inventory rules.
---

# E-Commerce Domain & Business Logic — ATELIER Women

This skill enforces strict domain integrity for ATELIER Women's single-brand luxury fashion business. All product models, pricing calculations, inventory state transitions, and tax computations must adhere to verified business rules.

---

## 1. Domain Entities & Branded Identifiers

Sensitive domain identifiers use TypeScript branded types from `src/types/index.ts`:

- `ProductId`: Unique product identifier (e.g., `prod-w-01`).
- `SKU`: Specific variant stock-keeping unit (e.g., `SKU-DRS-SLK-CHM-S`).
- `OrderId`: Formal customer order reference (e.g., `ORD-20261117-9821`).
- `CustomerId`: User identifier matching Supabase Auth `id` (UUID).
- `PaymentId`: Razorpay payment transaction identifier (`pay_...`).

---

## 2. Product & Variant Hierarchy

```text
Product (e.g., Pleated Silk Crepe Midi Dress)
├── Base Attributes: name, slug, description, categoryId, collectionIds
├── Media: images[] (min 3:4 portrait), colorName, colorHex
├── Commercial: basePrice, originalPrice, discountBadge
└── Variants (SKU Level)
    ├── Variant 1: Size XS (SKU-DRS-SLK-CHM-XS, stock: 4)
    ├── Variant 2: Size S  (SKU-DRS-SLK-CHM-S,  stock: 8)
    ├── Variant 3: Size M  (SKU-DRS-SLK-CHM-M,  stock: 12)
    └── Variant 4: Size L  (SKU-DRS-SLK-CHM-L,  stock: 0 -> OUT_OF_STOCK)
```

- **SKU Generation Standard**: `SKU-{CATEGORY_CODE}-{PRODUCT_ABBR}-{COLOR_ABBR}-{SIZE}`
- **Approved Women's Sizes**: `XS`, `S`, `M`, `L`, `XL`, `XXL`.
- **Approved Categories**:
  - `dresses` ("Dresses & Gowns")
  - `ethnic-wear` ("Kurtas & Ethnic Sets")
  - `tops` ("Tops & Tailored Shirts")
  - `bottom-wear` ("Trousers & Skirts")

---

## 3. Authoritative Pricing & Tax Rules (GST)

1. **Inclusive Pricing**: All customer-facing prices in INR include Indian Goods & Services Tax (GST).
2. **Fashion Apparel GST Tiers**:
   - Garments with sale value **≤ ₹1,000**: **5% GST** (2.5% CGST + 2.5% SGST, or 5% IGST).
   - Garments with sale value **> ₹1,000**: **12% GST** (6% CGST + 6% SGST, or 12% IGST).
3. **Price Calculation Formula**:
   $$\text{Taxable Value} = \frac{\text{Selling Price}}{1 + \text{GST Rate}}$$
   $$\text{GST Amount} = \text{Selling Price} - \text{Taxable Value}$$
4. **Authoritative Backend Execution**: While the frontend calculates optimistic estimates for instant UI rendering, **Cloud Functions** are the sole authoritative calculation engine for orders, invoices, and payment capture.

---

## 4. Stock & Inventory State Transitions

Stock levels transition strictly through the defined state machine:

```mermaid
stateDiagram-v2
    [*] --> AVAILABLE : Initial Restock
    AVAILABLE --> RESERVED : Checkout Started (TTL: 10m)
    RESERVED --> AVAILABLE : Reservation Timeout / Cart Abandoned
    RESERVED --> COMMITTED : Payment Captured (Order Placed)
    COMMITTED --> DISPATCHED : Packed & Handed to Courier
    DISPATCHED --> DELIVERED : Marked Delivered by Admin
    DELIVERED --> RETURNED : Return QC Passed & Restocked
    RETURNED --> AVAILABLE : Restocked to Warehouse
```

- **Stock Depletion**: Unencumbered stock (`availableQuantity`) decreases immediately when a reservation is placed.
- **Out of Stock**: When `availableQuantity <= 0`, garment variant is marked `OUT_OF_STOCK` and cannot be added to bag.

---

## 5. Prohibited Practices

- ❌ **NO client-side final totals**: Never allow the browser to tell the payment gateway how much money to charge; the backend must recalculate from catalog database records.
- ❌ **NO menswear or unrelated apparel**: Never add men's categories, men's size charts, or unisex sizing.
- ❌ **NO negative inventory**: Stock balance must never drop below zero.
- ❌ **NO multiple currencies**: INR (₹) is the sole operating currency.
