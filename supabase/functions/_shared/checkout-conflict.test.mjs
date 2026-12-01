import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  checkoutConflictCodes,
  createCheckoutConflictResponse,
} from './checkout-conflict.ts';

test('each checkout conflict has a distinct diagnostic code and trace id', async () => {
  const codes = Object.keys(checkoutConflictCodes);
  assert.equal(new Set(codes).size, codes.length);

  const response = createCheckoutConflictResponse(
    'CHECKOUT_CHANGED',
    'Your checkout changed.',
    { conflictFields: ['items', 'delivery_address', 'customer_email'], traceId: 'trace-test' }
  );
  const body = await response.json();

  assert.equal(response.status, 409);
  assert.equal(body.code, 'CHECKOUT_CHANGED');
  assert.equal(body.traceId, 'trace-test');
  assert.deepEqual(body.conflictFields, ['items', 'delivery_address']);
});

test('checkout conflict logs include only safe diagnostics', async () => {
  const originalWarn = console.warn;
  const entries = [];
  console.warn = (entry) => entries.push(JSON.parse(entry));
  try {
    createCheckoutConflictResponse(
      'CHECKOUT_CHANGED',
      'Checkout changed.',
      { conflictFields: ['subtotal'], traceId: 'trace-safe' }
    );
  } finally {
    console.warn = originalWarn;
  }

  assert.deepEqual(entries, [{
    event: 'checkout.conflict',
    code: 'CHECKOUT_CHANGED',
    traceId: 'trace-safe',
    conflictFields: ['subtotal'],
  }]);
});
