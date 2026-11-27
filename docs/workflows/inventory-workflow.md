# Centralized Inventory Consistency & Reservation Workflow

> **Core Objective**: Absolute Zero Overselling across Own-Brand Storefront Sales Channels  
> **Mechanism**: Two-Phase Distributed Locking with Dynamic Cloud Tasks Expiry & Contention Mitigation  
> **Target Scale**: Supports high-concurrency flash drops without document write bottleneck

---

## 1. Inventory State Machine & Unit Lifecycle

Every garment unit moves through strictly defined state transitions that synchronize atomically with Order and Payment state machines:

```mermaid
stateDiagram-v2
    [*] --> Available : Inbound Stock Receipt (GRN Inspection)
    
    Available --> Reserved : Shopper initiates checkout (Phase 1)
    Reserved --> Available : Dynamic TTL Expiry (Cloud Tasks) / Cart abandoned
    
    Reserved --> Committed : Payment Captured & Verified (Phase 2)
    Committed --> Shipped : Warehouse Pick, Pack & Courier Handover
    
    Shipped --> Delivered : Courier delivery confirmed
    Shipped --> RTO : Failed delivery / Customer rejection
    
    Delivered --> ReturnInitiated : Customer return authorized (within 7 days)
    ReturnInitiated --> QCInspection : Parcel received at warehouse
    
    QCInspection --> Available : QC Passed (Tags intact, unworn, restocked)
    QCInspection --> Damaged : QC Failed (Stained, damaged, worn)
    
    RTO --> Available : Undamaged parcel restocked into inventory
    Damaged --> [*] : Liquidated / Written off
```

---

## 2. Dynamic Reservation TTL & High-Velocity Contention Mitigation

### 2.1 Dynamic Reservation TTL Strategy
A static 15-minute reservation TTL is **not universally optimal**:
- **Standard Catalog Shopping**: TTL is set to **15 minutes** (`brandSettings.checkoutReservationTtlMinutes = 15`), giving customers ample time for multi-step bank OTP authentication and UPI intent approval.
- **Limited Promotional Drops / Flash Sales**: TTL is dynamically shortened to **5 minutes** (`brandSettings.flashDropReservationTtlMinutes = 5`), preventing scarce stock from being locked up by indecisive carts while high-intent buyers are waiting.

### 2.2 Firestore Contention Mitigation: Distributed Reservation Documents
Firestore Native Mode limits writes on a single document to **~1 sustained write per second**. During a flash drop with 1,000 shoppers checking out in 10 seconds, modifying a single `inventory/{warehouseId}_{sku}` document directly causes transaction contention and retry aborts.

**Architectural Solution**:
1. During high-velocity checkout, the system writes a separate document to `inventoryReservations/{orderId}_{sku}`.
2. The transaction asserts that the sum of active reservations plus committed orders does not exceed total physical stock.
3. The parent inventory document balances are reconciled via transactional background aggregation, eliminating single-document write locks and preventing hot-document contention.

---

## 3. Resilient Two-Phase Locking Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Shopper
    participant Checkout as checkoutService
    participant DB as Cloud Firestore
    participant CloudTasks as Google Cloud Tasks
    participant Razorpay as Razorpay API

    Customer->>Checkout: Submits Cart & Starts Checkout
    Checkout->>DB: runTransaction() -> Check Available Stock >= Qty
    DB-->>Checkout: Stock confirmed
    Checkout->>DB: Write reservation token: inventoryReservations/{orderId}_{sku}
    Checkout->>DB: Create Order (status: PENDING_PAYMENT)
    Checkout->>CloudTasks: Schedule ReleaseReservationTask (TTL: 5 or 15 mins)
    Checkout-->>Customer: Return Razorpay order session details

    alt Normal Flow: Payment Captured in Time
        Razorpay->>Checkout: Webhook: payment.captured (HMAC Verified)
        Checkout->>DB: Order Status -> CONFIRMED
        Checkout->>DB: Transition reservation token: Reserved -> Committed
        Checkout->>CloudTasks: Cancel Scheduled ReleaseReservationTask
    else Delayed Task Scenario
        Note over CloudTasks: Cloud Tasks runs after network delay (e.g., Minute 18)
        CloudTasks->>DB: Inspects Order Document
        alt Order is already CONFIRMED
            CloudTasks->>CloudTasks: Abort cleanly (Do not cancel paid order!)
        else Order is still PENDING_PAYMENT
            CloudTasks->>DB: Order Status -> CANCELLED (Reason: PAYMENT_EXPIRED)
            CloudTasks->>DB: Mark reservation token: EXPIRED
        end
    else Late Payment Capture Race Condition
        Note over Customer: Payment captures at Min 15:02 (After TTL expired order at Min 15:00)
        Razorpay->>Checkout: Webhook: payment.captured for CANCELLED order
        Checkout->>DB: runTransaction() -> Check if stock is still available
        alt Stock Still Available
            Checkout->>DB: Re-reserve stock & update Order: CONFIRMED
            Checkout->>Checkout: Log LATE_CAPTURE_RESOLVED
        else Stock Sold Out
            Checkout->>DB: Order Status -> PAYMENT_RECEIVED_OUT_OF_STOCK
            Checkout->>Razorpay: payments.refund({ paymentId, amount, reason: 'OUT_OF_STOCK' })
            Checkout->>Customer: Email/WhatsApp alert with 100% refund confirmation & apology voucher
        end
    end
```

---

## 4. Multi-Warehouse Stock Allocation & Balancing

When our own-brand business operates multiple fulfillment centers (e.g., Primary Warehouse Mumbai + Secondary Warehouse Bangalore):
1. **Pincode Routing Engine**: Allocates stock reservation to the warehouse with the lowest courier transit time and lowest shipping cost to customer destination.
2. **Split-Shipment Prevention**: Prioritizes single-shipment fulfillment from one warehouse whenever possible to reduce logistics fees and packaging waste.
3. **Internal Stock Transfers**: Stock movements between warehouses require a formal `StockTransfer` document with IN_TRANSIT status and dual sign-off (Dispatch Lead and Receiving Lead).
