import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { validateCheckoutRequest, hasInsufficientStock } from './checkout-request-validation.ts';
import { obtainPersistedPaymentOrder } from './payment-order-coordinator.ts';
import { captureWithClaim } from './capture-coordinator.ts';
import { calculatePayablePaise, isExactPaiseMatch, rupeesToPaise } from './checkout-money.ts';

const claim = (overrides = {}) => ({
  state: 'CLAIMED',
  mode: 'CREATE',
  session_id: 'session-1',
  claim_token: 'claim-1',
  attempt_number: 1,
  receipt: 'session1-1',
  current_razorpay_order_id: null,
  amount: 1299,
  currency: 'INR',
  finalized_order_id: null,
  ...overrides,
});

const gatewayOrder = {
  id: 'order_test_1',
  receipt: 'session1-1',
  amount: 129900,
  currency: 'INR',
};

test('validates payload before gateway work and reports insufficient stock', () => {
  assert.equal(validateCheckoutRequest({ items: [] }).code, 'MISSING_CHECKOUT_SESSION');
  assert.equal(
    validateCheckoutRequest({ checkoutSessionId: 'cs1', deliveryAddress: {}, items: [] }).code,
    'EMPTY_ORDER'
  );
  assert.equal(hasInsufficientStock(1, 2), true);
  assert.equal(hasInsufficientStock(2, 2), false);
});

test('successful checkout persists attempt before returning the Razorpay order', async () => {
  const calls = [];
  const result = await obtainPersistedPaymentOrder(claim(), {
    findByReceipt: async () => null,
    createOrder: async (input) => {
      calls.push(['create', input]);
      return gatewayOrder;
    },
    persistAttempt: async (input) => {
      calls.push(['persist', input]);
      return true;
    },
  });
  assert.equal(result.state, 'READY');
  assert.equal(result.order.id, gatewayOrder.id);
  assert.equal(calls[0][1].amount, 129900);
  assert.deepEqual(calls.map(([kind]) => kind), ['create', 'persist']);
});

test('GST-inclusive prices, quantities, shipping, discounts, and free shipping use integer paise', () => {
  assert.equal(calculatePayablePaise(rupeesToPaise('1299'), 0, rupeesToPaise('120')), 141900);
  const productSubtotalPaise = rupeesToPaise('1299.00') + rupeesToPaise('250.50') * 2;
  assert.equal(productSubtotalPaise, 180000);
  assert.equal(calculatePayablePaise(productSubtotalPaise, rupeesToPaise('100'), rupeesToPaise('120')), 182000);
  assert.equal(calculatePayablePaise(rupeesToPaise('1499'), 0, rupeesToPaise('120')), 161900);
  assert.equal(calculatePayablePaise(rupeesToPaise('1600'), 0, 0), 160000);
  assert.equal(rupeesToPaise('1419.00'), 141900);
  assert.equal(rupeesToPaise('1.005'), 101);
});

test('Razorpay order creation sends exactly the checkout payable paise amount', async () => {
  let sentAmount;
  await obtainPersistedPaymentOrder(claim({ amount: 1419 }), {
    findByReceipt: async () => null,
    createOrder: async (input) => {
      sentAmount = input.amount;
      return { ...gatewayOrder, amount: input.amount };
    },
    persistAttempt: async () => true,
  });
  assert.equal(sentAmount, 141900);
  assert.equal(isExactPaiseMatch(141900, 141900), true);
  assert.equal(isExactPaiseMatch(141900, 139800), false);
});

test('duplicate checkout claim does not create another gateway order', async () => {
  let gatewayCalls = 0;
  const result = await obtainPersistedPaymentOrder({ state: 'BUSY' }, {
    findByReceipt: async () => { gatewayCalls += 1; return null; },
    createOrder: async () => { gatewayCalls += 1; return gatewayOrder; },
    persistAttempt: async () => { gatewayCalls += 1; return true; },
  });
  assert.equal(result.state, 'BUSY');
  assert.equal(gatewayCalls, 0);
});

test('gateway order is never returned when payment attempt persistence fails', async () => {
  await assert.rejects(
    obtainPersistedPaymentOrder(claim(), {
      findByReceipt: async () => gatewayOrder,
      createOrder: async () => { throw new Error('should not create when receipt lookup succeeds'); },
      persistAttempt: async () => false,
    }),
    /Payment attempt could not be saved/
  );
});

test('retry recovers an order created before a gateway response timeout', async () => {
  let creates = 0;
  let persisted = false;
  const result = await obtainPersistedPaymentOrder(claim(), {
    findByReceipt: async () => (creates ? gatewayOrder : null),
    createOrder: async () => {
      creates += 1;
      throw new Error('network timeout after gateway accepted order');
    },
    persistAttempt: async () => { persisted = true; return true; },
  });
  assert.equal(result.state, 'READY');
  assert.equal(creates, 1);
  assert.equal(persisted, true);
});

test('checkout rejects a mismatched gateway amount or receipt before persistence', async () => {
  let persisted = false;
  await assert.rejects(
    obtainPersistedPaymentOrder(claim(), {
      findByReceipt: async () => ({ ...gatewayOrder, amount: 1 }),
      createOrder: async () => gatewayOrder,
      persistAttempt: async () => { persisted = true; return true; },
    }),
    /does not match/
  );
  assert.equal(persisted, false);
});

test('authorized verification captures once and confirms the resulting gateway state', async () => {
  let captureCalls = 0;
  const result = await captureWithClaim({
    claim: async () => 'CLAIMED',
    capture: async () => { captureCalls += 1; return { id: 'pay1', status: 'captured' }; },
    fetchCurrent: async () => null,
    release: async () => {},
  });
  assert.equal(result.state, 'CAPTURED');
  assert.equal(captureCalls, 1);
});

test('duplicate verification is blocked by the database capture claim', async () => {
  let captureCalls = 0;
  const result = await captureWithClaim({
    claim: async () => 'BUSY',
    capture: async () => { captureCalls += 1; return null; },
    fetchCurrent: async () => null,
    release: async () => {},
  });
  assert.equal(result.state, 'BUSY');
  assert.equal(captureCalls, 0);
});

test('ambiguous capture is reconciled from Razorpay before any second capture', async () => {
  let captureCalls = 0;
  const result = await captureWithClaim({
    claim: async () => 'CLAIMED',
    capture: async () => { captureCalls += 1; return null; },
    fetchCurrent: async () => ({ id: 'pay1', status: 'captured', captured: true }),
    release: async () => {},
  });
  assert.equal(result.state, 'CAPTURED');
  assert.equal(captureCalls, 1);
});

test('authorized payment not captured releases the claim for a later safe retry', async () => {
  let released = 0;
  const result = await captureWithClaim({
    claim: async () => 'CLAIMED',
    capture: async () => ({ id: 'pay1', status: 'authorized' }),
    fetchCurrent: async () => null,
    release: async () => { released += 1; },
  });
  assert.equal(result.state, 'AUTHORIZED');
  assert.equal(released, 1);
});

test('modal dismissal records cancellation through the atomic failure RPC', async () => {
  const source = await readFile(new URL('../verify-razorpay-payment/index.ts', import.meta.url), 'utf8');
  assert.match(source, /reportAttemptStatus\s*===\s*'FAILED'\s*\?\s*'FAILED'\s*:\s*'CANCELLED'/);
  assert.match(source, /record_checkout_payment_failure/);
  assert.match(source, /failureResult\?\.state === 'CAPTURED' \|\| failureResult\?\.state === 'PAID'/);
});

test('webhook duplicate delivery and finalization failure preserve retryability', async () => {
  const source = await readFile(new URL('../razorpay-webhook/index.ts', import.meta.url), 'utf8');
  assert.match(source, /uq_payment_events_rzp_event_id|duplicate_event_id/);
  assert.match(source, /insertError\.code === '23505'/);
  assert.match(source, /finErr \|\| !finalizedOrderId/);
  assert.match(source, /payment_events'\)\s*\.delete\(\)\s*\.eq\('id', eventId\)/);
  assert.match(source, /Order finalization failed; retry delivery\./);
  assert.match(source, /record_checkout_payment_failure/);
});

test('refund path reserves an idempotent transaction before calling Razorpay and maps both outcomes', async () => {
  const source = await readFile(new URL('../process-razorpay-refund/index.ts', import.meta.url), 'utf8');
  assert.ok(source.indexOf("'reserve_razorpay_refund'") < source.indexOf("fetch(`https://api.razorpay.com/v1/payments/${paymentId}/refund`"));
  assert.match(source, /p_amount_paise: refundAmountPaise/);
  assert.match(source, /amount: refundAmountPaise/);
  assert.match(source, /txStatus\s*=\s*\n\s*rzpRawStatus === 'processed'/);
  assert.match(source, /rzpRawStatus === 'failed'/);
  assert.match(source, /'X-Razorpay-Idempotency': idempotencyKey/);
  assert.match(source, /Refund amount must match the coupon-adjusted amount persisted for the returned item/);
  assert.match(source, /Retry with the same idempotency key/);
});

test('coupon allocation is persisted for returns and invoices prefer immutable line allocations', async () => {
  const checkoutSource = await readFile(new URL('../create-razorpay-order/index.ts', import.meta.url), 'utf8');
  const invoiceSource = await readFile(new URL('../../../src/features/invoices/services/invoice-service.ts', import.meta.url), 'utf8');
  const lifecycleMigration = await readFile(new URL('../../migrations/20261201000001_coupon_refund_order_lifecycle.sql', import.meta.url), 'utf8');
  assert.match(checkoutSource, /couponDiscountByUnitPaise/);
  assert.match(checkoutSource, /couponSnapshot/);
  assert.match(checkoutSource, /p_order_total: merchandiseGrossTotal/);
  assert.match(checkoutSource, /p_customer_id: uid/);
  assert.doesNotMatch(checkoutSource, /p_subtotal: merchandiseGrossTotal|p_user_id: uid/);
  assert.match(invoiceSource, /persistedCouponDiscountPaise/);
  assert.match(lifecycleMigration, /set_order_request_return_snapshot/);
  assert.match(lifecycleMigration, /couponDiscountByUnitPaise/);
  assert.match(lifecycleMigration, /v_return_gross_paise := v_unit_gross_paise \* v_quantity \+ LEAST\(v_quantity, v_unit_gross_remainder\)/);
  assert.match(lifecycleMigration, /v_request\.status NOT IN \('PENDING', 'UNDER_REVIEW', 'APPROVED', 'PROCESSING'\)/);
  assert.ok(lifecycleMigration.indexOf('A settled return makes the whole order read-only') < lifecycleMigration.indexOf("IF NEW.request_type <> 'RETURN' THEN"));
});

test('refund reservation RPC serializes per order and is executable only by service_role', async () => {
  const migration = await readFile(new URL('../../migrations/20261201000001_coupon_refund_order_lifecycle.sql', import.meta.url), 'utf8');
  assert.match(migration, /CREATE OR REPLACE FUNCTION public\.reserve_razorpay_refund/);
  assert.match(migration, /WHERE id = p_order_id FOR UPDATE/);
  assert.match(migration, /auth\.role\(\) IS DISTINCT FROM 'service_role'/);
  assert.match(migration, /TO service_role/);
  assert.match(migration, /status IN \('PROCESSING', 'SUCCESSFUL'\)/);
});
