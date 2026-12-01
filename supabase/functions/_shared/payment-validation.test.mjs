import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { afterEach, test } from 'node:test';
import { checkoutValidationError } from './payment-validation.ts';

const originalWarn = console.warn;
const logs = [];

afterEach(() => {
  console.warn = originalWarn;
  logs.length = 0;
});

test('returns a sanitized structured 400 response and matching safe diagnostic', async () => {
  console.warn = (message) => logs.push(JSON.parse(message));

  const response = checkoutValidationError(
    'INSUFFICIENT_STOCK',
    'An item no longer has enough stock. Update your bag and try again.'
  );
  const body = await response.json();

  assert.equal(response.status, 400);
  assert.equal(body.code, 'INSUFFICIENT_STOCK');
  assert.equal(body.error, 'An item no longer has enough stock. Update your bag and try again.');
  assert.match(body.traceId, /^[0-9a-f-]{36}$/i);
  assert.deepEqual(logs, [
    {
      event: 'checkout.validation_rejected',
      function: 'create-razorpay-order',
      code: 'INSUFFICIENT_STOCK',
      traceId: body.traceId,
    },
  ]);
});

test('every checkout creation 400 branch uses the structured diagnostic helper', async () => {
  const source = await readFile(
    new URL('../create-razorpay-order/index.ts', import.meta.url),
    'utf8'
  );
  const requestValidation = await readFile(
    new URL('./checkout-request-validation.ts', import.meta.url),
    'utf8'
  );
  const codes = [
    'INVALID_JSON',
    'MISSING_CHECKOUT_SESSION',
    'MISSING_DELIVERY_ADDRESS',
    'EMPTY_ORDER',
    'INVALID_PRODUCT_IDS',
    'INVALID_ITEM_SELECTION',
    'PRODUCT_UNAVAILABLE',
    'INVALID_QUANTITY',
    'SIZE_UNAVAILABLE',
    'INSUFFICIENT_STOCK',
    'INVALID_TAX_CONFIGURATION',
    'INVALID_COUPON',
    'ORDER_AMOUNT_TOO_LOW',
  ];

  for (const code of codes) {
    assert.ok(source.includes(`'${code}'`) || requestValidation.includes(`'${code}'`), `${code} must remain represented by structured validation`);
  }

  assert.doesNotMatch(source, /status:\s*400/);
});
