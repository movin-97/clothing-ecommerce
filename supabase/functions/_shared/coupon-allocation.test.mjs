import test from 'node:test';
import assert from 'node:assert/strict';
import {
  allocateCouponDiscountPaise,
  calculateInclusiveTaxPaise,
} from './coupon-allocation.ts';

test('allocates an order coupon proportionally in integer paise with stable remainder handling', () => {
  const result = allocateCouponDiscountPaise(
    10_001,
    [
      { productId: 'a', categorySlug: 'dresses', lineTotalPaise: 10_000, quantity: 1 },
      { productId: 'b', categorySlug: 'tops', lineTotalPaise: 20_000, quantity: 2 },
    ],
    [],
    []
  );

  assert.deepEqual(result.map((line) => line.discountPaise), [3_334, 6_667]);
  assert.equal(result.reduce((sum, line) => sum + line.discountPaise, 0), 10_001);
  assert.equal(result[1]?.discountByUnitPaise.reduce((sum, value) => sum + value, 0), 6_667);
});

test('applies a product-specific discount only to eligible product lines', () => {
  const result = allocateCouponDiscountPaise(
    1_500,
    [
      { productId: 'eligible', categorySlug: 'dresses', lineTotalPaise: 3_000, quantity: 1 },
      { productId: 'other', categorySlug: 'tops', lineTotalPaise: 5_000, quantity: 1 },
    ],
    ['eligible'],
    []
  );

  assert.deepEqual(result.map((line) => line.discountPaise), [1_500, 0]);
});

test('applies category eligibility and rejects a discount larger than eligible merchandise', () => {
  const lines = [
    { productId: 'a', categorySlug: 'dresses', lineTotalPaise: 1_000, quantity: 1 },
    { productId: 'b', categorySlug: 'tops', lineTotalPaise: 5_000, quantity: 1 },
  ];
  const result = allocateCouponDiscountPaise(900, lines, [], ['dresses']);
  assert.deepEqual(result.map((line) => line.discountPaise), [900, 0]);
  assert.throws(() => allocateCouponDiscountPaise(1_001, lines, [], ['dresses']));
});

test('extracts included GST for reporting without changing the GST-inclusive payable amount', () => {
  const breakdown = calculateInclusiveTaxPaise(129_900, 0.12);
  assert.equal(breakdown.taxablePaise + breakdown.taxPaise, 129_900);
  assert.equal(breakdown.taxPaise, 13_918);
});
