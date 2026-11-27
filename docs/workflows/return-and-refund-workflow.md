# Returns, Exchanges & Warehouse Quality Control (QC) Workflow

> **Customer SLA**: 7-Day Hassle-Free Returns & Size Exchanges  
> **Refund Processing SLA**: 24–48 Hours Post-QC Approval (Instant UPI / Original Payment Mode)  
> **Logistics Integration**: Integrated Reverse Pickup Logistics with Barcode Verification

---

## 1. Return & Exchange State Machine

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Shopper
    participant Storefront as Customer Portal (/account/orders)
    participant Functions as returnsService
    participant DB as Cloud Firestore
    participant Courier as Logistics Courier (Reverse Pickup)
    participant Warehouse as Warehouse QC Terminal
    participant Razorpay as Razorpay Refunds API

    Customer->>Storefront: 1. Clicks "Return / Exchange" on Delivered Order
    Storefront->>Functions: 2. Verifies eligibility (<= 7 days from delivery date & non-hygiene category)
    Customer->>Storefront: 3. Selects Return Reason & Uploads Garment Photo
    alt Customer Chooses "Size Exchange"
        Customer->>Storefront: 4. Selects Replacement Size (e.g., M -> L)
        Storefront->>Functions: 5. Reserves replacement SKU in warehouse
    end

    Functions->>DB: 6. Create Return Document (Status: PENDING_APPROVAL)
    Functions->>Courier: 7. Schedule Reverse Pickup at Customer Address
    Courier-->>Customer: 8. Courier Agent picks up item with inspection barcode
    Courier->>Warehouse: 9. Delivers returned parcel to fulfillment facility

    Warehouse->>Warehouse: 10. Operator scans AWB & conducts physical QC inspection
    alt QC Passed (Tags intact, unworn, unwashed)
        Warehouse->>Functions: 11. POST /api/returns/qc-pass (inspection notes, photos)
        alt Return Type == 'SIZE_EXCHANGE'
            Functions->>DB: 12a. Create replacement order (Auto-confirmed)
            Functions-->>Customer: 13a. Dispatch replacement order tracking link
        else Return Type == 'REFUND'
            Functions->>Razorpay: 12b. payments.refund({ paymentId, amount })
            Razorpay-->>Functions: Return { id: 'rfnd_123', arn: 'bank_arn_456' }
            Functions->>DB: 13b. Record in refunds collection & update return: REFUNDED
            Functions-->>Customer: 14b. Email/SMS notification with Bank ARN
        end
        Functions->>DB: 15. Increment physical available stock in inventory
    else QC Failed (Item worn, tags cut, perfume odor, stained)
        Warehouse->>Functions: 11. POST /api/returns/qc-reject (reason, damage photos)
        Functions->>DB: 12. Update return document: REJECTED
        Functions->>Courier: 13. Schedule Return-to-Customer (RTC) dispatch
        Functions-->>Customer: 14. Rejection notice with photographic evidence
    end
```

---

## 2. Return Eligibility Rules Engine

A return or exchange request is validated against strict automated rules before approval:

1. **7-Day Eligibility Window**:
   - Calculated as: `currentTimestamp <= order.deliveredAt + 7 days`.
   - Requests submitted after 7 days are automatically rejected with a clear policy notice.
2. **Category Hygiene Restrictions**:
   - **Returnable Items**: T-Shirts, Shirts, Trousers, Cargoes, Jeans, Jackets, Hoodies, Overcoats, Blazers.
   - **Non-Returnable (Hygiene Policy)**: Boxer shorts, innerwear, socks, masks, perfumes/fragrances.
3. **Item Condition Invariants**:
   - Original brand swing tags attached and untampered.
   - Garment unwashed, unworn, free from cosmetic stains, perfume scents, or smoke odors.

---

## 3. Warehouse Physical QC Inspection Desk

When a reverse pickup parcel arrives at the warehouse returns desk:

1. **Barcode Scan**: The operator scans the return AWB or return ID on the packing slip.
2. **Standardized 4-Point Inspection Checklist**:
   - [ ] **Tag Check**: Are all brand swing tags and barcode labels intact and untampered?
   - [ ] **Wear Check**: Are collars, cuffs, underarms, and seams free from stretch or wear marks?
   - [ ] **Odor & Cleanliness Check**: Is the garment free from detergent wash odors, perfume, smoke, or body odor?
   - [ ] **Fabric Integrity**: Are there any snags, tears, missing buttons, or broken zippers?
3. **Outcome Execution**:
   - **PASS**: The operator submits digital sign-off. Stock is credited to the warehouse `availableQuantity` balance. Financial refund or exchange order creation is triggered immediately.
   - **FAIL**: The operator must photograph the defect (minimum 2 photos). The system schedules a Return-to-Customer (RTC) shipment, and the customer is emailed an explanation along with the photos.
