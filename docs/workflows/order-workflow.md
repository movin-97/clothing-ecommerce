# Order Fulfillment Lifecycle & State Machine

> **Scope**: End-to-End Fulfillment, Packing, Shipping, Delivery, Invoicing, and Cancellation Rules  
> **Order States**: 10 Formally Defined Stages with Transition Guards  
> **Logistics Architecture**: Admin Manual Shipping & Fulfillment Management (No External Courier APIs)

---

## 1. Fulfillment State Machine

The order lifecycle progresses through 10 formally guarded stages:

```mermaid
stateDiagram-v2
    [*] --> PENDING_PAYMENT : Checkout session created
    
    PENDING_PAYMENT --> CONFIRMED : Payment Captured / COD Verified
    PENDING_PAYMENT --> CANCELLED : 15-min TTL Expiry / Drop
    
    CONFIRMED --> ALLOCATED : Warehouse stock assigned to picklist
    CONFIRMED --> CANCELLED : Customer self-cancellation
    
    ALLOCATED --> PACKED : Picked & packaged with GST invoice
    ALLOCATED --> CANCELLED : Pre-pack cancellation
    
    PACKED --> SHIPPED : AWB generated & handed to courier
    
    SHIPPED --> OUT_FOR_DELIVERY : Reached destination delivery hub
    OUT_FOR_DELIVERY --> DELIVERED : OTP verified delivery confirmation
    OUT_FOR_DELIVERY --> RTO_INITIATED : Delivery failed / Customer refused
    
    RTO_INITIATED --> RTO_DELIVERED : Returned back to warehouse facility
    
    DELIVERED --> RETURN_INITIATED : Customer return request approved (<= 7 days)
    RETURN_INITIATED --> RETURNED : Physical QC passed at warehouse
    
    DELIVERED --> [*]
    CANCELLED --> [*]
    RETURNED --> [*]
    RTO_DELIVERED --> [*]
```

---

## 2. State Transition Guards & Rules

| From State | Allowed To States | Actor Permitted | Pre-Conditions & Guards | Stock Impact |
| :--- | :--- | :--- | :--- | :--- |
| `PENDING_PAYMENT` | `CONFIRMED` | Razorpay Webhook / Staff (COD) | Cryptographic HMAC signature verified OR COD OTP verified. | `Reserved` -> `Committed` |
| `PENDING_PAYMENT` | `CANCELLED` | Cloud Tasks (TTL) / Customer | Dynamic TTL expired or user dropped cart. | `Reserved` -> `Available` |
| `CONFIRMED` | `ALLOCATED` | OrderManager / System | Assigned to warehouse picklist; item barcode verified. | None (already committed) |
| `CONFIRMED` | `CANCELLED` | Customer / OrderManager | Item not yet packed; 100% automated refund triggered. | `Committed` -> `Available` |
| `ALLOCATED` | `PACKED` | Warehouse Staff | Barcode scanned; thermal invoice inserted into polybag. | None |
| `PACKED` | `SHIPPED` | Warehouse Lead / Courier | Courier manifest signed; AWB number recorded in Firestore. | `Committed` -> `Shipped` |
| `SHIPPED` | `OUT_FOR_DELIVERY` | Logistics Webhook | Destination courier hub out-for-delivery scan received. | None |
| `OUT_FOR_DELIVERY` | `DELIVERED` | Logistics Webhook | Successful delivery confirmation ping with POD. | None |
| `OUT_FOR_DELIVERY` | `RTO_INITIATED` | Logistics Webhook | 3 failed delivery attempts or explicit customer rejection. | None |
| `RTO_INITIATED` | `RTO_DELIVERED` | Warehouse Staff | Undamaged parcel received at warehouse; restocked. | `Shipped` -> `Available` |
| `DELIVERED` | `RETURN_INITIATED` | Customer / Support | Delivered <= 7 days ago; non-hygiene item category. | None |

---

## 3. Indian GST Tax Invoicing Workflow

Under Section 31 of the Central Goods and Services Tax (CGST) Act 2017, an official tax invoice must be issued at the time of delivery or removal of goods:

### 3.1 Invoice Identifier & Header Requirements
- **Sequential Invoice Number**: Brand-specific sequential series (e.g., `INV/BRAND/26-27/004912`).
- **Brand Legal Entity & GSTIN**: Legal entity name, registered office address, and 15-character GSTIN (e.g., `27AAACS1234F1Z5` - Maharashtra State Code 27).
- **Customer Details**: Billing & Shipping name, address, and 2-digit State Code.
- **HSN Codes**:
  - HSN `6109`: T-shirts, singlets, and other vests (knitted or crocheted).
  - HSN `6203`: Men's suits, jackets, blazers, trousers, shorts (woven).
  - HSN `6204`: Women's dresses, skirts, trousers (woven).

### 3.2 Tax Slab Computation
- **Garments with Sale Price <= ₹1,000**: **5% GST**
  - Intra-State (Customer in same state as warehouse): 2.5% CGST + 2.5% SGST.
  - Inter-State (Customer in different state): 5% IGST.
- **Garments with Sale Price > ₹1,000**: **12% GST**
  - Intra-State: 6% CGST + 6% SGST.
  - Inter-State: 12% IGST.

### 3.3 Document Archival & Delivery
- Invoices are dynamically generated as PDFs using `@fashion-platform/business-logic` invoice templates.
- Stored permanently in Cloud Storage under `invoices/{brandId}/{orderId}.pdf`.
- Automatically attached as a PDF to the order confirmation and dispatch emails.
- Printed as thermal packing slips (4x6 inch format) to accompany the physical parcel.

---

## 4. Admin Manual Shipping & Delivery Management Workflow

In accordance with our single-brand launch requirements, shipping and delivery are managed **manually through the Admin Dashboard**, eliminating third-party courier API subscriptions, recurring logistics platform fees, and external aggregator failures:

### 4.1 Step 1: Pick, Pack & Invoicing
1. Order moves to `ALLOCATED` when assigned to warehouse staff.
2. Warehouse operator generates and prints the 4x6" thermal packing slip and official GST tax invoice PDF directly from the Admin Dashboard.
3. Items are inspected, scanned, and polybagged with the printed invoice.
4. Order status transitions to `PACKED`.

### 4.2 Step 2: Courier Partner Selection & Manual AWB Entry
1. The warehouse staff physically books the consignment with their preferred courier partner (e.g., Delhivery, Blue Dart, DTDC, India Post, Speed Post, or Local Delivery).
2. Inside Admin Dashboard (`apps/admin`), the operator opens the packed order and:
   - Selects the **Courier Partner** from a predefined dropdown list.
   - Enters the physical **Air Waybill (AWB) / Tracking Number**.
   - Optionally inputs the courier tracking URL.
3. The system stores the consignment details directly in the order document (`shipping.courierName`, `shipping.trackingNumber`, `shipping.trackingUrl`).

### 4.3 Step 3: Dispatch Handover (`SHIPPED`)
1. At courier pickup handover, the operator clicks **"Mark Dispatched"**.
2. Order status transitions from `PACKED` to `SHIPPED`.
3. An automated customer email / SMS notification is dispatched containing the courier name, tracking number, and tracking link.
4. Staff can generate a daily **Batch Dispatch Manifest PDF** summarizing all dispatched parcels for the courier driver to sign.

### 4.4 Step 4: Tracking Updates & Delivery Confirmation
1. Staff periodically reviews pending shipments or updates milestones (`OUT_FOR_DELIVERY`, `DELIVERED`, `RTO_INITIATED`) directly in the Admin Dashboard.
2. When the customer confirms delivery or delivery is verified with the courier receipt, the order is transitioned to `DELIVERED`.
3. In case of failed deliveries (3 attempts) or customer refusal, the order is marked `RTO_INITIATED`, moving to `RTO_DELIVERED` once received back at the warehouse.

### 4.5 Step 5: Reverse Logistics for Returns
1. For authorized customer returns, warehouse staff either:
   - Manually books a reverse courier pickup and provides the AWB to the customer.
   - Instructs the customer to self-ship to the warehouse address with reimbursement.
2. When the return package arrives, the operator inspects the parcel at the returns desk and executes the 4-point QC checklist.
