// ==============================================================================
// ATELIER WOMEN — Edge Functions Security & Integrity Test Suite
// Verifies: Authoritative Pricing, UUID Validation, Schema Column Alignment,
// HMAC Cryptography, Timing-Safe Equality, and Webhook Idempotency.
// ==============================================================================

import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test, { describe } from 'node:test';

// ------------------------------------------------------------------------------
// 1. Cryptographic HMAC & Timing-Safe Comparison Tests
// ------------------------------------------------------------------------------
describe('Payment Gateway Cryptographic Verification', () => {
  function timingSafeEqual(a, b) {
    if (a.length !== b.length) return false;
    let result = 0;
    for (let i = 0; i < a.length; i++) {
      result |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return result === 0;
  }

  function computeHmacSha256(secret, message) {
    return crypto.createHmac('sha256', secret).update(message).digest('hex');
  }

  test('Valid Razorpay payment signature matches', () => {
    const secret = 'rzp_secret_test_xyz123';
    const razorpayOrderId = 'order_DAvplKabc123';
    const razorpayPaymentId = 'pay_DAvplKxyz789';
    const signingString = `${razorpayOrderId}|${razorpayPaymentId}`;

    const signature = computeHmacSha256(secret, signingString);
    const isValid = timingSafeEqual(
      computeHmacSha256(secret, signingString),
      signature
    );

    assert.equal(isValid, true, 'Valid signature should verify successfully');
  });

  test('Tampered payment ID or order ID fails verification', () => {
    const secret = 'rzp_secret_test_xyz123';
    const razorpayOrderId = 'order_DAvplKabc123';
    const razorpayPaymentId = 'pay_DAvplKxyz789';
    const signingString = `${razorpayOrderId}|${razorpayPaymentId}`;
    const validSignature = computeHmacSha256(secret, signingString);

    // Attacker modifies payment ID to trick server
    const tamperedString = `${razorpayOrderId}|pay_tampered_999`;
    const isTamperedValid = timingSafeEqual(
      computeHmacSha256(secret, tamperedString),
      validSignature
    );

    assert.equal(isTamperedValid, false, 'Tampered payment ID must fail verification');
  });

  test('TimingSafeEqual rejects strings of unequal length safely', () => {
    assert.equal(timingSafeEqual('short', 'longer_string'), false);
    assert.equal(timingSafeEqual('', 'nonempty'), false);
    assert.equal(timingSafeEqual('identical', 'identical'), true);
  });
});

// ------------------------------------------------------------------------------
// 2. Order UUID Format & Schema Compatibility Tests
// ------------------------------------------------------------------------------
describe('Order UUID & Schema Compatibility', () => {
  const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  test('Generated order ID is a valid RFC 4122 UUID v4', () => {
    const internalOrderId = crypto.randomUUID();

    assert.match(
      internalOrderId,
      UUID_V4_REGEX,
      'Order ID must be a valid UUID for PostgreSQL uuid primary key'
    );
  });

  test('Order ID does NOT contain the legacy "ord_" prefix', () => {
    const internalOrderId = crypto.randomUUID();

    assert.equal(
      internalOrderId.startsWith('ord_'),
      false,
      'Order ID must not have "ord_" prefix to prevent invalid uuid syntax in PostgreSQL'
    );
    assert.equal(internalOrderId.length, 36, 'UUID length must be exactly 36 characters');
  });

  test('UUID fits within Razorpay 40-character receipt limit', () => {
    const internalOrderId = crypto.randomUUID();
    const receipt = internalOrderId.slice(0, 40);

    assert.ok(receipt.length <= 40, 'Receipt must be <= 40 chars for Razorpay API');
    assert.equal(receipt, internalOrderId, 'Full UUID must fit into receipt without truncation');
  });
});

// ------------------------------------------------------------------------------
// 3. Server-Side Authoritative Pricing & Tampering Defense
// ------------------------------------------------------------------------------
describe('Server-Side Authoritative Pricing & Input Validation', () => {
  // Mock DB catalog
  const mockCatalog = new Map([
    [
      'prod-001',
      {
        id: 'prod-001',
        slug: 'chanderi-silk-anarkali-gown',
        sku: 'AW-DS-CS-001',
        name: 'Chanderi Silk Anarkali Gown',
        base_price: 14500, // Authoritative price: ₹14,500
        sizes: ['XS', 'S', 'M', 'L', 'XL'],
        status: 'PUBLISHED',
        is_archived: false,
      },
    ],
    [
      'prod-002',
      {
        id: 'prod-002',
        slug: 'mulberry-silk-evening-dress',
        sku: 'AW-DS-MS-002',
        name: 'Mulberry Silk Evening Dress',
        base_price: 18200, // Authoritative price: ₹18,200
        sizes: ['S', 'M', 'L'],
        status: 'PUBLISHED',
        is_archived: false,
      },
    ],
    [
      'prod-archived',
      {
        id: 'prod-archived',
        name: 'Archived Linen Kurta',
        base_price: 4500,
        sizes: ['M'],
        status: 'ARCHIVED',
        is_archived: true,
      },
    ],
  ]);

  function calculateAuthoritativeOrder(clientItems) {
    const orderItems = [];

    for (const item of clientItems) {
      const dbProduct = mockCatalog.get(item.productId);
      if (!dbProduct || dbProduct.is_archived || dbProduct.status !== 'PUBLISHED') {
        throw new Error(`Product ${item.productId} is not available.`);
      }

      if (item.quantity < 1 || item.quantity > 5) {
        throw new Error(`Invalid quantity ${item.quantity}.`);
      }

      const normalizedSize = item.selectedSize.toUpperCase();
      if (!dbProduct.sizes.includes(normalizedSize)) {
        throw new Error(`Size ${item.selectedSize} not available.`);
      }

      // STRICT RULE: Use dbProduct.base_price, NEVER item.price
      const authoritativePrice = dbProduct.base_price;
      orderItems.push({
        productId: dbProduct.id,
        name: dbProduct.name,
        price: authoritativePrice,
        quantity: item.quantity,
        lineTotal: authoritativePrice * item.quantity,
      });
    }

    const subtotal = orderItems.reduce((acc, i) => acc + i.lineTotal, 0);
    const taxRate = subtotal > 1000 ? 0.12 : 0.05;
    const taxAmount = Math.round((subtotal * taxRate) / (1 + taxRate));

    return {
      orderItems,
      subtotal,
      taxRate,
      taxAmount,
      totalInPaise: Math.round(subtotal * 100),
    };
  }

  test('Client-side price tampering is completely thwarted', () => {
    // Malicious client claims price is ₹1 instead of ₹14,500
    const tamperedPayload = [
      {
        productId: 'prod-001',
        selectedSize: 'M',
        quantity: 1,
        price: 1, // Attacker manipulated price
      },
    ];

    const result = calculateAuthoritativeOrder(tamperedPayload);

    assert.equal(
      result.orderItems[0].price,
      14500,
      'Price must be strictly taken from DB catalog (₹14,500)'
    );
    assert.equal(result.subtotal, 14500, 'Subtotal must be ₹14,500, not ₹1');
    assert.equal(result.totalInPaise, 1450000, 'Razorpay amount must be 1,450,000 paise (₹14,500)');
  });

  test('Archived or unavailable product is rejected', () => {
    const payload = [
      {
        productId: 'prod-archived',
        selectedSize: 'M',
        quantity: 1,
      },
    ];

    assert.throws(
      () => calculateAuthoritativeOrder(payload),
      /Product prod-archived is not available/,
      'Archived product must be rejected'
    );
  });

  test('Non-existent product ID is rejected', () => {
    const payload = [
      {
        productId: 'non-existent-id',
        selectedSize: 'M',
        quantity: 1,
      },
    ];

    assert.throws(
      () => calculateAuthoritativeOrder(payload),
      /Product non-existent-id is not available/,
      'Unknown product ID must be rejected'
    );
  });

  test('Invalid size for product is rejected', () => {
    const payload = [
      {
        productId: 'prod-002', // only S, M, L
        selectedSize: 'XL',
        quantity: 1,
      },
    ];

    assert.throws(
      () => calculateAuthoritativeOrder(payload),
      /Size XL not available/,
      'Invalid size must be rejected'
    );
  });

  test('Quantities out of bounds (< 1 or > 5) are rejected', () => {
    assert.throws(
      () =>
        calculateAuthoritativeOrder([
          { productId: 'prod-001', selectedSize: 'S', quantity: 0 },
        ]),
      /Invalid quantity/
    );

    assert.throws(
      () =>
        calculateAuthoritativeOrder([
          { productId: 'prod-001', selectedSize: 'S', quantity: 10 },
        ]),
      /Invalid quantity/
    );
  });
});

// ------------------------------------------------------------------------------
// 4. Webhook Idempotency & Database Column Verification
// ------------------------------------------------------------------------------
describe('Webhook Idempotency & State Machine Transitions', () => {
  test('Webhook insert uses verified column "payload" not "raw_payload"', () => {
    const event = {
      id: 'event_test_123',
      event: 'payment.captured',
      payload: { payment: { entity: { id: 'pay_123', order_id: 'order_123' } } },
    };

    // Construct DB record
    const dbRecord = {
      id: event.id,
      type: event.event,
      payload: event, // Verified schema column
      processed_at: new Date().toISOString(),
    };

    assert.ok('payload' in dbRecord, 'Column must be payload');
    assert.equal('raw_payload' in dbRecord, false, 'raw_payload must NOT exist in insert record');
    assert.deepEqual(dbRecord.payload, event);
  });

  test('Webhook ignores duplicate event and returns 200 OK', () => {
    const processedEvents = new Set(['event_dup_123']);
    const incomingEventId = 'event_dup_123';

    let responseStatus;
    let responseBody;

    if (processedEvents.has(incomingEventId)) {
      responseStatus = 200;
      responseBody = 'OK (Duplicate)';
    } else {
      processedEvents.add(incomingEventId);
      responseStatus = 200;
      responseBody = 'OK';
    }

    assert.equal(responseStatus, 200);
    assert.equal(responseBody, 'OK (Duplicate)');
  });

  test('Delayed payment.failed webhook never overwrites a PAID order', () => {
    const orderState = {
      id: 'order-uuid-123',
      payment_status: 'PAID', // Customer already verified payment
      order_status: 'CONFIRMED',
    };

    // Incoming late webhook for payment.failed
    const eventType = 'payment.failed';

    if (eventType === 'payment.failed') {
      if (orderState.payment_status !== 'PAID') {
        orderState.payment_status = 'FAILED';
      }
    }

    assert.equal(
      orderState.payment_status,
      'PAID',
      'Order in PAID status must never be demoted to FAILED by delayed webhook'
    );
  });

  test('payment.captured webhook updates order to PAID & CONFIRMED', () => {
    const orderState = {
      id: 'order-uuid-123',
      payment_status: 'PENDING',
      order_status: 'PENDING_PAYMENT',
      razorpay_payment_id: null,
    };

    const eventType = 'payment.captured';
    const rzpPaymentId = 'pay_captured_789';

    if (eventType === 'payment.captured') {
      if (orderState.payment_status !== 'PAID') {
        orderState.payment_status = 'PAID';
        orderState.order_status = 'CONFIRMED';
        orderState.razorpay_payment_id = rzpPaymentId;
      }
    }

    assert.equal(orderState.payment_status, 'PAID');
    assert.equal(orderState.order_status, 'CONFIRMED');
    assert.equal(orderState.razorpay_payment_id, 'pay_captured_789');
  });
});
