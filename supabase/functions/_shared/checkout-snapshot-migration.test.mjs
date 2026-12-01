import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

test('checkout snapshot compatibility preserves coupon allocation comparisons', async () => {
  const sql = await readFile(
    new URL('../../migrations/20261201000003_checkout_coupon_snapshot_guard.sql', import.meta.url),
    'utf8'
  );

  assert.equal((sql.match(/v_session\.coupon_code IS NULL/g) || []).length, 2);
  assert.equal((sql.match(/v_session\.discount_amount = 0/g) || []).length, 2);
  assert.equal((sql.match(/ELSE value - ARRAY\['grossLineTotalPaise'\]::TEXT\[\]/g) || []).length, 2);
  assert.match(sql, /'couponDiscountByUnitPaise'[\s\S]*?'couponSnapshot'/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.claim_checkout_order_creation[\s\S]*?FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /GRANT EXECUTE ON FUNCTION public\.claim_checkout_order_creation[\s\S]*?TO service_role/);
});
