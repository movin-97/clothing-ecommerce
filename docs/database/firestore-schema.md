# Cloud Firestore Database Schema Specification (Modernized)

> **Database**: Google Cloud Firestore (Native Mode)  
> **Region**: `asia-south1` (Mumbai, India)  
> **Total Document Collections**: 36 Document Collections Fully Specified  

---

## 1. Multi-Tenant Organization & Brand Entities

### 1.1 `organizations/{orgId}`
- **Purpose**: Top-level corporate umbrella holding brands.
- **Fields**:
  - `id`: `string` (UUID v4)
  - `legalName`: `string` (e.g., "OmniFashion Enterprises India Pvt Ltd")
  - `cin`: `string` (Corporate Identification Number)
  - `pan`: `string` (Permanent Account Number)
  - `registeredAddress`: `AddressObject`
  - `createdAt`: `Timestamp` (ServerTimestamp)
  - `updatedAt`: `Timestamp` (ServerTimestamp)

### 1.2 `brands/{brandId}`
- **Purpose**: Individual clothing brand identity and tenant boundary.
- **Fields**:
  - `id`: `string` (e.g., "brand_snitch_core", "brand_street_drop")
  - `orgId`: `string` (FK: `organizations/{orgId}`)
  - `name`: `string` (Display brand name)
  - `slug`: `string` (Unique URL slug)
  - `status`: `'ACTIVE' | 'SUSPENDED' | 'ARCHIVED'`
  - `defaultCurrency`: `'INR'`
  - `createdAt`: `Timestamp`
  - `updatedAt`: `Timestamp`

### 1.3 `brandSettings/{brandId}`
- **Purpose**: Theming, visual assets, shipping policy, configurable TTLs, and tax registration.
- **Fields**:
  - `brandId`: `string` (Document ID matches `brands/{brandId}`)
  - `gstin`: `string` (15-character Indian GSTIN)
  - `theme`: `object`
    - `primaryColor`: `string` (Hex)
    - `accentColor`: `string` (Hex)
    - `fontFamily`: `string`
    - `borderRadius`: `string`
  - `logos`: `object`
    - `lightUrl`: `string`
    - `darkUrl`: `string`
    - `faviconUrl`: `string`
  - `shippingPolicy`: `object`
    - `freeShippingThreshold`: `number` (in INR, e.g., 999)
    - `standardShippingFee`: `number` (in INR, e.g., 99)
    - `codFee`: `number` (in INR, e.g., 79)
  - `checkoutReservationTtlMinutes`: `number` (Default: 15; for standard orders)
  - `flashDropReservationTtlMinutes`: `number` (Default: 5; for high-velocity drops)
  - `supportEmail`: `string`
  - `supportPhone`: `string`

---

## 2. Inventory & Supply Chain Entities

### 2.1 `inventory/{inventoryId}`
- **Purpose**: Physical warehouse stock balance aggregated per SKU.
- **Document ID Format**: `{warehouseId}_{sku}`
- **Fields**:
  - `id`: `string`
  - `sku`: `string` (FK: `productVariants.sku`)
  - `warehouseId`: `string` (FK: `warehouses/{warehouseId}`)
  - `brandId`: `string`
  - `availableQuantity`: `number` (Unencumbered stock ready for sale)
  - `reservedQuantity`: `number` (Locked in active checkout sessions)
  - `committedQuantity`: `number` (Sold; awaiting dispatch)
  - `damagedQuantity`: `number` (Quarantined)
  - `safetyStockThreshold`: `number` (Minimum threshold before low stock alert)
  - `updatedAt`: `Timestamp`

### 2.2 `inventoryReservations/{reservationId}` (NEW - Contention Mitigation)
- **Purpose**: Distributed reservation token to prevent Firestore 1 write/sec contention on hot SKU documents during flash drops.
- **Document ID Format**: `{orderId}_{sku}`
- **Fields**:
  - `id`: `string`
  - `orderId`: `string`
  - `sku`: `string`
  - `warehouseId`: `string`
  - `quantity`: `number`
  - `status`: `'RESERVED' | 'COMMITTED' | 'EXPIRED' | 'RELEASED'`
  - `expiresAt`: `Timestamp`
  - `createdAt`: `Timestamp`

### 2.3 `warehouses/{warehouseId}`
- **Fields**:
  - `id`: `string`
  - `name`: `string` (e.g., "Bhiwandi Central Fulfillment Hub")
  - `code`: `string` (e.g., "WH-BHIWANDI-01")
  - `address`: `AddressObject`
  - `pincode`: `string`
  - `isActive`: `boolean`

### 2.4 `suppliers/{supplierId}`
- **Fields**:
  - `id`: `string`
  - `name`: `string`
  - `contactPerson`: `string`
  - `email`: `string`
  - `phone`: `string`
  - `gstin`: `string`
  - `address`: `AddressObject`

### 2.5 `purchaseOrders/{poId}`
- **Fields**:
  - `id`: `string`
  - `supplierId`: `string`
  - `status`: `'DRAFT' | 'SENT' | 'PARTIALLY_RECEIVED' | 'COMPLETED' | 'CANCELLED'`
  - `lines`: `Array<{ sku: string, orderedQty: number, receivedQty: number, unitCost: number }>`
  - `totalAmount`: `number`
  - `expectedDeliveryDate`: `Timestamp`
  - `createdAt`: `Timestamp`

### 2.6 `stockMovements/{movementId}`
- **Purpose**: Immutable append-only audit trail for all stock adjustments.
- **Fields**:
  - `id`: `string` (UUID v4)
  - `sku`: `string`
  - `warehouseId`: `string`
  - `movementType`: `'RESERVATION' | 'COMMIT' | 'RELEASE' | 'ADJUSTMENT' | 'GRN_RECEIPT' | 'RETURN_RESTOCK'`
  - `quantityDelta`: `number`
  - `balanceAfter`: `number`
  - `referenceType`: `'ORDER' | 'CHECKOUT_SESSION' | 'PURCHASE_ORDER' | 'MANUAL_AUDIT'`
  - `referenceId`: `string`
  - `actorUid`: `string`
  - `notes`: `string`
  - `createdAt`: `Timestamp`

---

## 3. Product Catalog & Merchandising Entities

### 3.1 `products/{productId}`
- **Fields**:
  - `id`: `string` (UUID v4)
  - `brandId`: `string` (Mandatory tenant identifier)
  - `title`: `string`
  - `slug`: `string`
  - `description`: `string`
  - `categoryId`: `string`
  - `subcategoryId`: `string`
  - `collectionIds`: `string[]`
  - `gender`: `'MEN' | 'WOMEN' | 'UNISEX'`
  - `fit`: `'OVERSIZED' | 'SLIM' | 'RELAXED' | 'REGULAR'`
  - `fabric`: `string`
  - `washCare`: `string`
  - `hsnCode`: `string`
  - `countryOfOrigin`: `'India'`
  - `manufacturerDetails`: `string`
  - `packerDetails`: `string`
  - `basePrice`: `number`
  - `compareAtPrice`: `number | null`
  - `costPrice`: `number`
  - `images`: `Array<{ url: string, alt: string, isPrimary: boolean, sortOrder: number }>`
  - `videos`: `Array<{ url: string, thumbnail: string }>`
  - `status`: `'DRAFT' | 'PUBLISHED' | 'ARCHIVED'`
  - `isFeatured`: `boolean`
  - `isTrending`: `boolean`
  - `isNewArrival`: `boolean`
  - `isArchived`: `boolean`
  - `ratingSummary`: `{ averageRating: number, totalReviews: number }`
  - `createdAt`: `Timestamp`
  - `updatedAt`: `Timestamp`

### 3.2 `productVariants/{variantId}`
- **Fields**:
  - `id`: `string` (UUID v4)
  - `productId`: `string`
  - `brandId`: `string`
  - `sku`: `string`
  - `barcode`: `string | null`
  - `size`: `'XS' | 'S' | 'M' | 'L' | 'XL' | 'XXL' | '3XL'`
  - `color`: `string`
  - `colorHex`: `string`
  - `variantPrice`: `number | null`
  - `weightGrams`: `number`
  - `dimensionsCm`: `{ length: number, width: number, height: number }`
  - `status`: `'ACTIVE' | 'DISCONTINUED'`
  - `createdAt`: `Timestamp`

### 3.3 `categories/{categoryId}`
- **Fields**:
  - `id`: `string`
  - `name`: `string`
  - `slug`: `string`
  - `parentId`: `string | null`
  - `description`: `string`
  - `imageUrl`: `string`
  - `isActive`: `boolean`
  - `displayOrder`: `number`

### 3.4 `collections/{collectionId}`
- **Fields**:
  - `id`: `string`
  - `brandId`: `string`
  - `title`: `string`
  - `slug`: `string`
  - `bannerUrl`: `string`
  - `isActive`: `boolean`
  - `startDate`: `Timestamp | null`
  - `endDate`: `Timestamp | null`

---

## 4. Customers & Modernized Staff Entities

### 4.1 `users/{userId}`
- **Fields**:
  - `id`: `string` (Firebase Auth `uid`)
  - `phoneNumber`: `string` (E.164)
  - `email`: `string | null`
  - `displayName`: `string`
  - `addresses`: `AddressObject[]`
  - `accountStatus`: `'ACTIVE' | 'FLAGGED_RTO' | 'SUSPENDED'`
  - `dpdpConsent`: `{ hasConsented: boolean, consentTimestamp: Timestamp, ipAddress: string }`
  - `createdAt`: `Timestamp`
  - `updatedAt`: `Timestamp`

### 4.2 `adminUsers/{adminId}`
- **Fields**:
  - `id`: `string` (Firebase Auth `uid`)
  - `email`: `string`
  - `fullName`: `string`
  - `role`: `'SuperAdmin' | 'ProductManager' | 'InventoryManager' | 'OrderManager' | 'FinanceManager' | 'MarketingManager' | 'CustomerSupport'`
  - `permissions`: `string[]`
  - `isActive`: `boolean`
  - `lastLoginAt`: `Timestamp`
  - `createdAt`: `Timestamp`

---

## 5. Orders, Checkout & Modernized Payments

### 5.1 `carts/{cartId}`
- **Fields**:
  - `id`: `string`
  - `customerId`: `string | null`
  - `brandId`: `string`
  - `items`: `Array<{ sku: string, productId: string, quantity: number, selectedSize: string, selectedColor: string }>`
  - `appliedCouponCode`: `string | null`
  - `expiresAt`: `Timestamp`
  - `updatedAt`: `Timestamp`

### 5.2 `orders/{orderId}`
- **Fields**:
  - `id`: `string` (e.g., `ORD-2026-894125`)
  - `brandId`: `string`
  - `customerId`: `string | null`
  - `salesChannel`: `'DIRECT_WEB' | 'MOBILE_APP'`
  - `status`: `'PENDING_PAYMENT' | 'CONFIRMED' | 'PACKED' | 'SHIPPED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'CANCELLED' | 'RETURNED' | 'PAYMENT_RECEIVED_OUT_OF_STOCK'`
  - `paymentStatus`: `'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED' | 'PARTIALLY_REFUNDED'`
  - `paymentMethod`: `'RAZORPAY_PREPAID' | 'CASH_ON_DELIVERY'`
  - `currency`: `'INR'`
  - `amounts`: `object`
    - `subtotal`: `number`
    - `discountAmount`: `number`
    - `shippingFee`: `number`
    - `codFee`: `number`
    - `taxableAmount`: `number`
    - `cgst`: `number`
    - `sgst`: `number`
    - `igst`: `number`
    - `total`: `number`
  - `shippingAddress`: `AddressObject`
  - `billingAddress`: `AddressObject`
  - `customerContact`: `{ fullName: string, phone: string, email: string }`
  - `razorpayOrderId`: `string | null`
  - `razorpayPaymentId`: `string | null`
  - `appliedCoupon`: `string | null`
  - `cancellationReason`: `string | null`
  - `createdAt`: `Timestamp`
  - `updatedAt`: `Timestamp`

### 5.3 `orderItems/{orderItemId}`
- **Fields**:
  - `id`: `string`
  - `orderId`: `string`
  - `brandId`: `string`
  - `productId`: `string`
  - `variantId`: `string`
  - `sku`: `string`
  - `productTitle`: `string`
  - `size`: `string`
  - `color`: `string`
  - `quantity`: `number`
  - `unitPrice`: `number`
  - `hsnCode`: `string`
  - `gstRate`: `number`
  - `itemImageUrl`: `string`

### 5.4 `payments/{paymentId}`
- **Fields**:
  - `id`: `string`
  - `orderId`: `string`
  - `brandId`: `string`
  - `customerId`: `string`
  - `gateway`: `'RAZORPAY'`
  - `gatewayOrderId`: `string`
  - `gatewayPaymentId`: `string | null`
  - `signatureVerified`: `boolean`
  - `amount`: `number`
  - `currency`: `'INR'`
  - `status`: `'CREATED' | 'CAPTURED' | 'FAILED' | 'REFUNDED' | 'PARTIALLY_REFUNDED'`
  - `refundedAmount`: `number`
  - `createdAt`: `Timestamp`

### 5.5 `paymentEvents/{eventId}`
- **Fields**:
  - `id`: `string` (Razorpay `x-razorpay-event-id`)
  - `eventType`: `string`
  - `processedAt`: `Timestamp`
  - `orderId`: `string`
  - `status`: `'SUCCESS' | 'DUPLICATE_IGNORED'`

### 5.6 `refunds/{refundId}`
- **Fields**:
  - `id`: `string`
  - `orderId`: `string`
  - `paymentId`: `string`
  - `razorpayRefundId`: `string`
  - `amount`: `number`
  - `reason`: `'CUSTOMER_RETURN' | 'OUT_OF_STOCK_CANCELLATION' | 'QC_REJECTION' | 'LATE_CAPTURE_REFUND'`
  - `status`: `'PROCESSED' | 'FAILED'`
  - `arn`: `string | null`
  - `createdAt`: `Timestamp`

---

## 6. Logistics, Reviews & Audit Logs

### 6.1 `shipments/{shipmentId}` (Manual Dispatch Management)
- **Fields**:
  - `id`: `string`
  - `orderId`: `string`
  - `courierName`: `string` (e.g. 'Delhivery', 'BlueDart', 'DTDC', 'IndiaPost', 'SpeedPost', 'Other')
  - `awbNumber`: `string` (Recorded manually from courier booking receipt)
  - `status`: `'MANIFESTED' | 'DISPATCHED' | 'OUT_FOR_DELIVERY' | 'DELIVERED' | 'RTO_INITIATED' | 'RTO_DELIVERED'`
  - `trackingUrl`: `string | null`
  - `packingSlipPdfUrl`: `string`
  - `invoicePdfUrl`: `string`
  - `dispatchedAt`: `Timestamp | null`
  - `deliveredAt`: `Timestamp | null`

### 6.2 `returns/{returnId}`
- **Fields**:
  - `id`: `string`
  - `orderId`: `string`
  - `customerId`: `string`
  - `brandId`: `string`
  - `returnType`: `'REFUND' | 'SIZE_EXCHANGE'`
  - `status`: `'PENDING_APPROVAL' | 'APPROVED' | 'PICKUP_SCHEDULED' | 'RECEIVED' | 'QC_PASSED' | 'QC_FAILED' | 'REJECTED' | 'REFUNDED'`
  - `items`: `Array<{ sku: string, quantity: number, returnReason: string, replacementSize?: string }>`
  - `createdAt`: `Timestamp`

### 6.3 `reviews/{reviewId}`
- **Fields**:
  - `id`: `string`
  - `productId`: `string`
  - `brandId`: `string`
  - `customerId`: `string`
  - `authorName`: `string`
  - `isVerifiedPurchase`: `boolean`
  - `rating`: `number`
  - `headline`: `string`
  - `body`: `string`
  - `fitFeedback`: `'RUNS_SMALL' | 'TRUE_TO_SIZE' | 'RUNS_LARGE'`
  - `status`: `'PENDING' | 'APPROVED' | 'REJECTED'`
  - `createdAt`: `Timestamp`

### 6.4 `auditLogs/{logId}`
- **Fields**:
  - `id`: `string`
  - `brandId`: `string | null`
  - `actorUid`: `string`
  - `actorEmail`: `string`
  - `action`: `string`
  - `entityCollection`: `string`
  - `entityId`: `string`
  - `beforeState`: `object | null`
  - `afterState`: `object | null`
  - `ipAddress`: `string`
  - `timestamp`: `Timestamp`

---

## 7. Entity Relationship Diagram (ERD)

```mermaid
erDiagram
    ORGANIZATION ||--o{ BRAND : owns
    BRAND ||--o{ BRAND_SETTINGS : configures
    BRAND ||--o{ STORE : operates
    BRAND ||--o{ PRODUCT : catalogs
    BRAND ||--o{ ORDER : fulfills
    BRAND ||--o{ INVENTORY : allocates
    BRAND ||--o{ COUPON : offers
    BRAND ||--o{ BANNER : displays

    PRODUCT ||--|{ PRODUCT_VARIANT : contains
    CATEGORY ||--o{ PRODUCT : classifies
    CATEGORY ||--o{ CATEGORY : subcategorizes
    COLLECTION }o--o{ PRODUCT : curates

    PRODUCT_VARIANT ||--o{ INVENTORY : tracked_in
    PRODUCT_VARIANT ||--o{ INVENTORY_RESERVATION : locks
    WAREHOUSE ||--o{ INVENTORY : stores
    WAREHOUSE ||--o{ PURCHASE_ORDER : receives
    SUPPLIER ||--o{ PURCHASE_ORDER : supplies
    INVENTORY ||--o{ STOCK_MOVEMENT : logs

    USER ||--o{ CART : maintains
    USER ||--o{ ORDER : places
    USER ||--o{ REVIEW : writes
    USER ||--o{ RETURN_REQUEST : initiates

    ORDER ||--|{ ORDER_ITEM : comprises
    ORDER ||--o| PAYMENT : transactions
    ORDER ||--o| SHIPMENT : dispatches
    ORDER ||--o{ RETURN_REQUEST : returns
    PAYMENT ||--o{ REFUND : credits
```

---

## 8. Composite Query Index Strategy

Configured in `firestore.indexes.json` to prevent scan penalties:

| Collection | Indexed Fields & Order | Query Scenario |
| :--- | :--- | :--- |
| `products` | `brandId ASC`, `status ASC`, `categoryId ASC`, `createdAt DESC` | Category PLP sorted by newest. |
| `products` | `brandId ASC`, `status ASC`, `isFeatured ASC`, `createdAt DESC` | Homepage featured drops carousel. |
| `products` | `brandId ASC`, `status ASC`, `isTrending ASC`, `createdAt DESC` | Trending fashion products grid. |
| `products` | `brandId ASC`, `status ASC`, `basePrice ASC` | Catalog sorted by Price: Low to High. |
| `products` | `brandId ASC`, `status ASC`, `basePrice DESC` | Catalog sorted by Price: High to Low. |
| `productVariants` | `productId ASC`, `status ASC`, `colorHex ASC` | Variant selector on PDP. |
| `orders` | `customerId ASC`, `createdAt DESC` | Customer order history portal. |
| `orders` | `brandId ASC`, `status ASC`, `createdAt DESC` | Admin order fulfillment queues. |
| `orders` | `brandId ASC`, `paymentStatus ASC`, `createdAt DESC` | Finance reconciliation queues. |
| `returns` | `brandId ASC`, `status ASC`, `createdAt DESC` | Warehouse return inspection desk. |
| `stockMovements`| `skuId ASC`, `createdAt DESC` | Inventory adjustment audit history. |
| `reviews` | `productId ASC`, `status ASC`, `rating DESC`, `createdAt DESC` | Product review section showing top ratings. |
| `auditLogs` | `brandId ASC`, `timestamp DESC` | Security audit log viewer. |
| `inventoryReservations` | `sku ASC`, `status ASC`, `expiresAt ASC` | Distributed reservation reconciliation worker. |

---

## 9. Data Retention & Archival Policy

- **Tax Invoices & Transaction Ledgers**: Retained for 8 years (compliant with Section 36 of the Indian CGST Act, 2017: 72 months from annual return due date). Invoices in active Firestore transitioned to cold Cloud Storage after 2 years.
- **Stock Movement Logs**: 5 years retention for audit defense.
- **Customer Profiles**: Retained while active; scrubbed/anonymized within 30 days of verified DPDP Act deletion request.
- **Abandoned Carts**: Automated TTL purge after 7 days.
- **Webhook Event Ledger**: Automated TTL purge after 90 days.
- **Reservation Tokens**: Reverted automatically upon 5 or 15-minute expiration.
