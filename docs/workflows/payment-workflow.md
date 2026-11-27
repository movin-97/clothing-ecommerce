# Razorpay Payment Architecture & Webhook Reconciliation

> **Payment Gateway**: Razorpay (India Node.js SDK `^2.9.5`)  
> **Currency**: Indian Rupee (`INR`)  
> **Security Protocol**: Constant-time HMAC-SHA256 Signature Verification & Webhook Idempotency Ledger  
> **Core Principle**: **Zero Client-Side Payments.** The browser client never creates orders, captures funds, or issues refunds directly.

---

## 1. Formal Payment State Machine

The payment transaction lifecycle operates through strictly guarded states:

```mermaid
stateDiagram-v2
    [*] --> CREATED : Order initiated via Razorpay Orders API
    
    CREATED --> AUTHORIZED : Customer approves bank/UPI authorization
    CREATED --> FAILED : Payment declined / Bank timeout / User cancelled
    
    AUTHORIZED --> CAPTURED : Auto-capture completed
    
    CAPTURED --> PARTIALLY_REFUNDED : Partial return authorized (e.g., 1 of 3 items)
    PARTIALLY_REFUNDED --> REFUNDED : Remaining balance refunded
    
    CAPTURED --> REFUNDED : Full order return / Cancellation refund
    
    FAILED --> [*]
    REFUNDED --> [*]
```

---

## 2. Webhook Idempotency & Replay Attack Defense

Razorpay guarantees at-least-once delivery of webhooks. Network retries can cause duplicate events to reach Cloud Functions. To ensure idempotency:

1. **Idempotency Collection (`paymentEvents/{eventId}`)**:
   - Every incoming webhook event carries a unique `x-razorpay-event-id`.
   - The Cloud Function executes an atomic transaction attempting to insert the event ID:
   ```typescript
   const eventRef = db.collection('paymentEvents').doc(eventId);
   const eventSnap = await transaction.get(eventRef);
   if (eventSnap.exists) {
     // Duplicate event already processed; return 200 OK immediately
     return { duplicate: true };
   }
   transaction.set(eventRef, {
     eventId,
     eventType: payload.event,
     processedAt: FieldValue.serverTimestamp()
   });
   ```
2. **Safe Idempotent Returns**: The webhook handler returns HTTP 200 immediately to prevent Razorpay retry storms.

---

## 3. Deterministic Late-Capture Workflow

A critical race condition occurs when a payment authorizes at minute 14:59 and Razorpay's webhook delivers at minute 15:02, after the 15-minute TTL task has already expired the order and returned reserved stock to the general pool:

```mermaid
graph TD
    WebhookArrives["Webhook: payment.captured Received"] --> CheckOrderState["Query Order Status in Firestore"]
    
    CheckOrderState -->|Status == PENDING_PAYMENT| StandardConfirm["Standard Flow:<br/>Order -> CONFIRMED<br/>Commit Stock (reserved -> committed)"]
    
    CheckOrderState -->|Status == CONFIRMED| SkipDuplicate["Duplicate Event:<br/>Return 200 OK (Already Confirmed)"]
    
    CheckOrderState -->|Status == CANCELLED| HandleLateCapture["Late Capture Handler:<br/>Check Physical Stock Availability"]
    
    HandleLateCapture -->|Stock Available| ReReserveStock["Re-Reserve Stock:<br/>Order -> CONFIRMED<br/>Log LATE_CAPTURE_RESOLVED"]
    
    HandleLateCapture -->|Stock Unavailable / Sold Out| AutoRefund["Stock Exhausted:<br/>Order -> PAYMENT_RECEIVED_OUT_OF_STOCK<br/>Trigger Automated 100% Refund via Razorpay API<br/>Dispatch Customer Apology Notification"]
```

---

## 4. Cryptographic Signature Mathematics

### 4.1 Synchronous Client Callback Verification
$$\text{payload} = \text{razorpay\_order\_id} + "|" + \text{razorpay\_payment\_id}$$
$$\text{expected\_signature} = \text{HMAC-SHA256}(\text{payload}, \text{RAZORPAY\_KEY\_SECRET})$$

Verified using constant-time comparison (`crypto.timingSafeEqual`) to eliminate timing attacks:

```typescript
// packages/business-logic/src/security/verifyPaymentSignature.ts
import crypto from 'node:crypto';

export function verifyPaymentSignature(
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string,
  keySecret: string
): boolean {
  const payload = `${razorpayOrderId}|${razorpayPaymentId}`;
  const expectedSignature = crypto
    .createHmac('sha256', keySecret)
    .update(payload)
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(razorpaySignature, 'utf-8'),
    Buffer.from(expectedSignature, 'utf-8')
  );
}
```

### 4.2 Webhook Signature Verification
$$\text{expected\_signature} = \text{HMAC-SHA256}(\text{raw\_body}, \text{RAZORPAY\_WEBHOOK\_SECRET})$$

---

## 5. Partial Refund Ledger & Multi-Item Returns

When a customer returns a single item from a multi-item purchase:

```typescript
// functions/src/modules/payments/services/processPartialRefund.ts
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import type { RazorpayClient } from '../adapters/RazorpayAdapter';

export async function processItemRefund(
  orderId: string,
  returnedItemId: string,
  refundAmountInPaise: number,
  reason: string,
  razorpayClient: RazorpayClient
) {
  const db = getFirestore();

  await db.runTransaction(async (transaction) => {
    const paymentQuery = db.collection('payments').where('orderId', '==', orderId).limit(1);
    const paymentSnap = await transaction.get(paymentQuery);
    if (paymentSnap.empty) {
      throw new Error(`No payment record found for order ${orderId}`);
    }
    const paymentDoc = paymentSnap.docs[0];
    const payment = paymentDoc.data();

    const currentRefundedAmount = payment.refundedAmount || 0;
    const additionalRefundRupees = refundAmountInPaise / 100;
    const newRefundedTotal = currentRefundedAmount + additionalRefundRupees;
    const isFullRefund = newRefundedTotal >= payment.amount;

    // 1. Call Razorpay API to execute the refund
    const refundResult = await razorpayClient.payments.refund(payment.gatewayPaymentId, {
      amount: refundAmountInPaise,
      notes: { orderId, returnedItemId, reason }
    });

    // 2. Update payment record state
    transaction.update(paymentDoc.ref, {
      refundedAmount: newRefundedTotal,
      status: isFullRefund ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
      updatedAt: FieldValue.serverTimestamp()
    });

    // 3. Write immutable record to refunds collection
    const refundDocRef = db.collection('refunds').doc();
    transaction.set(refundDocRef, {
      id: refundDocRef.id,
      orderId,
      brandId: payment.brandId,
      gatewayRefundId: refundResult.id,
      amount: additionalRefundRupees,
      currency: 'INR',
      status: 'PROCESSED',
      reason,
      arn: refundResult.acquirer_data?.arn || null,
      createdAt: FieldValue.serverTimestamp()
    });
  });
}
```
