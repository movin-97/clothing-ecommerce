---
name: order-inventory-shipping-and-returns
description: >-
  Governs order fulfillment, manual shipping updates, courier AWB tracking entry,
  7-day return lifecycles, and inventory synchronization for ATELIER Women.
  Use when implementing order tracking, shipping management, return authorization, or warehouse stock sync.
---

# Order, Inventory, Shipping & Returns Management — ATELIER Women

This skill enforces reliable post-purchase operations, manual fulfillment recording, and a clear 7-day luxury return protocol. Shipping and delivery are managed **manually through the admin dashboard**; automated courier APIs and third-party logistics aggregators are strictly excluded from the initial release.

---

## 1. Complete Order Status Lifecycle

Every order progresses through strict sequential states defined in `src/types/index.ts`:

| Status | Trigger Event | Allowed Transitions | Stock State |
| :--- | :--- | :--- | :--- |
| `PENDING_PAYMENT` | Checkout started | `CONFIRMED`, `CANCELLED` | `RESERVED` |
| `CONFIRMED` | Payment captured & verified | `ALLOCATED`, `CANCELLED` | `COMMITTED` |
| `ALLOCATED` | Assigned to warehouse batch | `PACKED`, `CANCELLED` | `COMMITTED` |
| `PACKED` | Garment inspected, boxed in luxury tissue | `SHIPPED` | `COMMITTED` |
| `SHIPPED` | Courier picked up box | `OUT_FOR_DELIVERY` | `COMMITTED` |
| `OUT_FOR_DELIVERY` | Local courier out for delivery | `DELIVERED`, `RTO_INITIATED` | `COMMITTED` |
| `DELIVERED` | Delivered to customer doorstep | `RETURN_INITIATED` | `COMMITTED` (Sold) |
| `CANCELLED` | Cancelled by customer or admin | Terminal | `RELEASED` to stock |
| `RTO_INITIATED` | Delivery failed (Undeliverable / Refused) | `RTO_DELIVERED` | `COMMITTED` |
| `RTO_DELIVERED` | Returned to warehouse | Terminal | `RESTOCKED` |
| `RETURN_INITIATED` | Customer requested return | `RETURN_APPROVED`, `RETURN_REJECTED` | In transit |
| `RETURNED` | QC passed; refund initiated | Terminal | `RESTOCKED` |

---

## 2. Manual Shipping & Fulfillment Architecture

The initial release uses a streamlined, reliable **Manual Shipping Management** workflow:

```text
Admin Fulfillment Queue (/admin/orders/[id]/ship)
├── Staff inputs:
│   ├── Courier Name (e.g., Blue Dart, Delhivery, DTDC, Speed Post)
│   ├── AWB / Tracking Number (e.g., BDL-98218491)
│   ├── Tracking URL (Optional direct tracking link)
│   └── Dispatch Timestamp
└── System action:
    ├── Updates order: status -> 'SHIPPED', shipping.courierName, shipping.awb
    ├── Appends entry to auditLogs/{logId}
    └── Generates customer-facing timeline update visible at /account/orders/[id] and /orders
```

---

## 3. Customer-Facing Order Tracking (`/orders`)

- Public lookup accessible via Order ID + Customer Mobile Number (no login required for quick lookup).
- Authenticated lookup within `/account/orders/[orderId]`.
- Displays a visual stepped timeline:
  1. *Order Placed* (Timestamp)
  2. *Handcrafted & Packed* (Atelier confirmation)
  3. *Dispatched* (Courier name + clickable AWB tracking link)
  4. *Out for Delivery*
  5. *Delivered*

---

## 4. 7-Day Return & Quality Control (QC) Protocol

1. **Eligibility Window**: Customers may initiate a return within **7 calendar days** of order delivery.
2. **Acceptable Return Reasons**:
   - Size/Fit issue (exchange or refund).
   - Defective weave or stitching.
   - Damaged transit packaging.
3. **Condition Requirement**: Tags attached, unworn, original luxury packaging preserved.
4. **Admin QC Inspection**:
   - Staff visually inspects garment at warehouse.
   - If Passed: Status -> `RETURNED`, stock is restocked to inventory, and a 100% refund is initiated via Razorpay API.
   - If Rejected: Staff records QC rejection note and photos; garment is returned to customer.

---

## 5. Prohibited Practices

- ❌ **NO third-party courier API integrations**: Do not integrate Shiprocket, Delhivery API, or ClickPost SDK.
- ❌ **NO marketplace order syncing**: Amazon, Flipkart, and Meesho syncs are strictly prohibited.
- ❌ **NO untracked status jumps**: Never transition an order directly from `PENDING_PAYMENT` to `DELIVERED`.
- ❌ **NO manual stock adjustments without audit trail**: Every inventory change must record `staffId`, `reason`, and `timestamp`.
