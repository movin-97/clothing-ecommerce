# Razorpay Payment Gateway Integration Specification

> **Payment Gateway**: Razorpay (India Node.js SDK `^2.9.5`)  
> **API Standard**: Razorpay Orders API v1, Payments API, and Refunds API  
> **Currency**: Indian Rupee (`INR`) — all gateway amounts denominated in Paise (1 INR = 100 Paise)  
> **Compliance & Isolation**: Zero credit card / UPI credentials stored on our servers; fully offloaded to PCI-DSS Level 1 compliant gateway.

---

## 1. Razorpay Gateway Adapter Contract (`IPaymentGatewayAdapter`)

To isolate external payment vendor dependencies behind Clean Architecture interfaces, all payment operations adhere to `IPaymentGatewayAdapter`:

```typescript
// packages/types/src/integrations/payment.ts

export interface CreateGatewayOrderInput {
  amountInPaise: number;
  currency: 'INR';
  receipt: string; // Internal Order ID
  notes: {
    brandId: string;
    customerId?: string;
    orderId: string;
  };
}

export interface GatewayOrderResult {
  gatewayOrderId: string; // razorpay_order_id
  amount: number;
  currency: string;
  receipt: string;
  status: 'created' | 'attempted' | 'paid';
}

export interface VerifyPaymentInput {
  gatewayOrderId: string;
  gatewayPaymentId: string;
  signature: string;
}

export interface ProcessGatewayRefundInput {
  gatewayPaymentId: string;
  amountInPaise: number;
  notes: {
    orderId: string;
    returnId?: string;
    reason: string;
  };
}

export interface GatewayRefundResult {
  gatewayRefundId: string; // razorpay_refund_id
  gatewayPaymentId: string;
  amount: number;
  currency: string;
  status: 'processed' | 'pending' | 'failed';
  arn?: string | null; // Bank Acquirer Reference Number
}

export interface IPaymentGatewayAdapter {
  createOrder(input: CreateGatewayOrderInput): Promise<GatewayOrderResult>;
  verifyPaymentSignature(input: VerifyPaymentInput): boolean;
  verifyWebhookSignature(rawBody: string, signature: string): boolean;
  processRefund(input: ProcessGatewayRefundInput): Promise<GatewayRefundResult>;
}
```

---

## 2. Production Razorpay Adapter Implementation

```typescript
// functions/src/integrations/razorpay/RazorpayAdapter.ts
import Razorpay from 'razorpay';
import crypto from 'node:crypto';
import type {
  IPaymentGatewayAdapter,
  CreateGatewayOrderInput,
  GatewayOrderResult,
  VerifyPaymentInput,
  ProcessGatewayRefundInput,
  GatewayRefundResult,
} from '@fashion-platform/types';

export class RazorpayAdapter implements IPaymentGatewayAdapter {
  private client: Razorpay;
  private keySecret: string;
  private webhookSecret: string;

  constructor(keyId: string, keySecret: string, webhookSecret: string) {
    this.client = new Razorpay({
      key_id: keyId,
      key_secret: keySecret,
    });
    this.keySecret = keySecret;
    this.webhookSecret = webhookSecret;
  }

  async createOrder(input: CreateGatewayOrderInput): Promise<GatewayOrderResult> {
    const order = await this.client.orders.create({
      amount: input.amountInPaise,
      currency: input.currency,
      receipt: input.receipt,
      notes: input.notes,
    });

    return {
      gatewayOrderId: order.id,
      amount: order.amount as number,
      currency: order.currency,
      receipt: order.receipt as string,
      status: order.status as 'created' | 'attempted' | 'paid',
    };
  }

  verifyPaymentSignature(input: VerifyPaymentInput): boolean {
    const payload = `${input.gatewayOrderId}|${input.gatewayPaymentId}`;
    const expected = crypto
      .createHmac('sha256', this.keySecret)
      .update(payload)
      .digest('hex');

    return crypto.timingSafeEqual(
      Buffer.from(input.signature, 'utf-8'),
      Buffer.from(expected, 'utf-8')
    );
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    const expected = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(rawBody)
      .digest('hex');

    return crypto.timingSafeEqual(
      Buffer.from(signature, 'utf-8'),
      Buffer.from(expected, 'utf-8')
    );
  }

  async processRefund(input: ProcessGatewayRefundInput): Promise<GatewayRefundResult> {
    const refund = await this.client.payments.refund(input.gatewayPaymentId, {
      amount: input.amountInPaise,
      notes: input.notes,
    });

    return {
      gatewayRefundId: refund.id,
      gatewayPaymentId: input.gatewayPaymentId,
      amount: (refund.amount as number) / 100,
      currency: refund.currency,
      status: refund.status as 'processed' | 'pending' | 'failed',
      arn: (refund as any).acquirer_data?.arn ?? null,
    };
  }
}
```

---

## 3. Mock Adapter for Offline Development & Automated CI

To enable unit testing and offline development without requiring live credentials:

```typescript
// functions/src/integrations/razorpay/MockRazorpayAdapter.ts
import type {
  IPaymentGatewayAdapter,
  CreateGatewayOrderInput,
  GatewayOrderResult,
  VerifyPaymentInput,
  ProcessGatewayRefundInput,
  GatewayRefundResult,
} from '@fashion-platform/types';

export class MockRazorpayAdapter implements IPaymentGatewayAdapter {
  async createOrder(input: CreateGatewayOrderInput): Promise<GatewayOrderResult> {
    return {
      gatewayOrderId: `order_mock_${Date.now()}`,
      amount: input.amountInPaise,
      currency: input.currency,
      receipt: input.receipt,
      status: 'created',
    };
  }

  verifyPaymentSignature(input: VerifyPaymentInput): boolean {
    return input.signature.startsWith('sig_valid_');
  }

  verifyWebhookSignature(rawBody: string, signature: string): boolean {
    return signature.startsWith('wh_valid_');
  }

  async processRefund(input: ProcessGatewayRefundInput): Promise<GatewayRefundResult> {
    return {
      gatewayRefundId: `rfnd_mock_${Date.now()}`,
      gatewayPaymentId: input.gatewayPaymentId,
      amount: input.amountInPaise / 100,
      currency: 'INR',
      status: 'processed',
      arn: `ARN_MOCK_${Math.floor(Math.random() * 1000000000)}`,
    };
  }
}
```

---

## 4. Webhook Event Catalog & Handling Rules

The webhook endpoint (`/api/webhooks/razorpay`) processes the following events:

| Event Name | Trigger Condition | System Action |
| :--- | :--- | :--- |
| `payment.captured` | Payment successfully captured by bank / UPI | Verifies signature -> checks idempotency -> transitions Order to `CONFIRMED` -> commits inventory stock |
| `payment.failed` | Card declined / insufficient funds / bank error | Logs failure reason to `payments` -> leaves Order as `PENDING_PAYMENT` to allow customer retry |
| `refund.processed` | Bank successfully credited refund | Updates `refunds` collection status to `PROCESSED` -> captures Bank ARN for customer dispute reference |

---

## 5. Security Invariants & PCI-DSS Boundaries

1. **Zero Raw Card Data**: The platform never touches, stores, or transmits credit/debit card numbers (PAN), CVVs, or cardholder PINs.
2. **Client-Side Razorpay Standard Checkout**: All sensitive card entries are handled via Razorpay's hosted checkout iframe or native UPI deep link apps.
3. **Secret Isolation**: `RAZORPAY_KEY_SECRET` and `RAZORPAY_WEBHOOK_SECRET` are never exposed to browser bundles or client code; they are loaded dynamically into Cloud Functions v2 via Google Cloud Secret Manager.
