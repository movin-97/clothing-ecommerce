---
name: cart-checkout-and-payment-experience
description: >-
  Governs shopping bag state, multi-step checkout workflows, server-side Razorpay order creation,
  HMAC signature verification, and webhook idempotency for ATELIER Women. Use when implementing
  cart drawers, checkout pages, payment gateways, webhook handlers, or refund processes.
---

# Cart, Checkout & Razorpay Payment Experience — ATELIER Women

This skill enforces secure, resilient, and transparent payment processing. Razorpay is the **sole payment gateway**. All payment order creation, webhook verification, and state transitions are strictly governed by trusted server-side rules.

---

## 1. Security Axioms: Zero Client-Side Payment Trust

1. **The browser NEVER communicates directly with Razorpay API credentials**. `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` reside strictly in server-side environment variables and are never bundled into client JavaScript.
2. **Never trust client-submitted prices**. The frontend sends only `{ sku, quantity, addressId }`. A trusted Supabase Edge Function queries the authoritative PostgreSQL catalog, calculates subtotal, discounts, GST, and shipping, and creates the Razorpay order (`razorpay.orders.create({ amount: amountInPaise, currency: 'INR', ... })`).
3. **Never mark an order PAID based on the client modal callback**. The client callback `handler(response)` is purely a visual trigger to show a processing screen. An order is marked `CONFIRMED` only after cryptographic HMAC signature verification on the server or via an authoritative webhook.

---

## 2. End-to-End Payment Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Customer
    participant Browser as Next.js Storefront
    participant Backend as Supabase Edge Function
    participant Razorpay as Razorpay API
    participant Database as PostgreSQL Database

    Customer->>Browser: Click "Place Order" (Cart Items)
    Browser->>Backend: createPaymentOrder(items, addressId)
    Backend->>Database: Validate Stock & Calculate True Total
    Backend->>Razorpay: orders.create({ amount: totalInPaise })
    Razorpay-->>Backend: { razorpayOrderId }
    Backend->>Database: Create Order (status: 'PENDING_PAYMENT')
    Backend-->>Browser: { razorpayOrderId, keyId, amount }
    
    Browser->>Customer: Open Razorpay Checkout Modal
    Customer->>Browser: Authorize Payment (UPI / Card / NetBanking)
    Browser->>Backend: verifyPaymentSignature(paymentData)
    
    Backend->>Backend: Verify HMAC-SHA256 Signature
    alt Signature Valid
        Backend->>Database: Order status -> 'CONFIRMED'
        Backend->>Database: Lock Stock -> 'COMMITTED'
        Backend-->>Browser: { success: true, orderId }
        Browser->>Customer: Show /checkout/success
    else Signature Invalid
        Backend-->>Browser: { success: false, error: 'TAMPERED' }
        Browser->>Customer: Show /checkout/failed with Retry CTA
    end
```

---

## 3. Cryptographic Verification & Idempotency

### 3.1 HMAC-SHA256 Verification Pattern
```typescript
import 'server-only';
import crypto from 'crypto';

export function verifyRazorpaySignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string
): boolean {
  const generatedSignature = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');

  // Constant-time comparison to prevent timing attacks
  return crypto.timingSafeEqual(
    Buffer.from(generatedSignature, 'utf8'),
    Buffer.from(signature, 'utf8')
  );
}
```

### 3.2 Idempotent Webhook Ledger
Every incoming payment webhook must record its event ID in the `payment_events` table:
- If event exists: Return `200 OK` immediately without re-executing stock deductions or duplicate status updates.
- If event does not exist: Execute order state update, log event payload, and return `200 OK`.

---

## 4. Late Capture & Stock Exhaustion Protocol

If a customer's payment confirmation arrives after their stock reservation has expired (10 minutes TTL):
1. Atomically inspect remaining warehouse inventory for each SKU.
2. If stock is still available: Confirm order and allocate stock immediately.
3. If sold out: Mark order `PAYMENT_RECEIVED_OUT_OF_STOCK`, immediately trigger an automated 100% refund via `razorpay.payments.refund(paymentId)`, and alert customer service.

---

## 5. Prohibited Practices

- ❌ **NO client-side order creation**: Never call Razorpay order endpoints from the browser.
- ❌ **NO storing credit card numbers or CVVs**: All sensitive card information is handled exclusively inside Razorpay's PCI-DSS Level 1 compliant modal.
- ❌ **NO alternate payment gateways**: Razorpay is the sole approved payment provider.
- ❌ **NO cart clearance before payment verification**: The cart must remain intact until verification succeeds.
