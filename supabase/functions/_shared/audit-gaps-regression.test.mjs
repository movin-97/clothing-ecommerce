import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { evaluateOrderItemsEligibility } from '../../../src/features/orders/utils/return-eligibility.ts';

const ROOT = path.resolve(process.cwd());
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Audit Gap Remediation Regression Suite', () => {
  const migrationSql = read(
    'supabase/migrations/20261225000001_audit_gaps_coupon_lifecycle_archival.sql'
  );

  it('GAP 1: enforces max_order_value inside PostgreSQL validate_coupon RPC & client fallback', () => {
    assert.match(migrationSql, /ADD COLUMN IF NOT EXISTS max_order_value NUMERIC\(10, 2\)/);
    assert.match(migrationSql, /v_coupon\.max_order_value IS NOT NULL AND v_coupon\.max_order_value > 0 AND v_check_subtotal > v_coupon\.max_order_value/);
    assert.match(migrationSql, /v_check_subtotal < v_coupon\.min_order_value/);

    const couponSvc = read('src/features/checkout/services/coupon-service.ts');
    assert.match(couponSvc, /max_order_value/);
    assert.match(couponSvc, /orderSubtotal > maxOrder/);

    const cartSummary = read('src/features/cart/components/CartSummary.tsx');
    assert.doesNotMatch(cartSummary, /handleApplyCoupon/);
    assert.match(cartSummary, /Coupon codes can be applied on the/);
  });

  it('GAP 2: provides zero-enumeration boolean has_unclaimed_guest_orders RPC and gates ClaimGuestOrderCard', () => {
    assert.match(migrationSql, /CREATE OR REPLACE FUNCTION public\.has_unclaimed_guest_orders\(\)\s+RETURNS BOOLEAN/);
    assert.match(migrationSql, /v_confirmed_at IS NULL/);
    assert.match(migrationSql, /REVOKE ALL ON FUNCTION public\.has_unclaimed_guest_orders\(\) FROM PUBLIC, anon/);

    const ordersPage = read('src/app/(store)/account/orders/page.tsx');
    assert.match(ordersPage, /rpc\('has_unclaimed_guest_orders'\)/);
    assert.match(ordersPage, /user && !isAnonymous && hasUnclaimedGuestOrders &&/);
    assert.doesNotMatch(ordersPage, /hasUnclaimedGuestOrders \|\| Boolean\(claimOrderRef\)/);
  });

  it('GAP 3 & 5: enforces sequential order transitions, blocks cancel after SHIPPED & scopes DELIVERY_FAILED at DB layer', () => {
    assert.match(migrationSql, /CREATE OR REPLACE FUNCTION public\.enforce_order_status_transition\(\)/);
    assert.match(migrationSql, /WHEN 'CONFIRMED'\s+THEN ARRAY\['PROCESSING', 'CANCELLED'\]/);
    assert.match(migrationSql, /WHEN 'PROCESSING'\s+THEN ARRAY\['PACKED', 'CANCELLED'\]/);
    assert.match(migrationSql, /WHEN 'PACKED'\s+THEN ARRAY\['SHIPPED', 'CANCELLED'\]/);
    assert.match(migrationSql, /WHEN 'SHIPPED'\s+THEN ARRAY\['OUT_FOR_DELIVERY', 'DELIVERY_FAILED'\]/);
    assert.match(migrationSql, /WHEN 'OUT_FOR_DELIVERY'\s+THEN ARRAY\['DELIVERED', 'DELIVERY_FAILED'\]/);
    assert.match(migrationSql, /CREATE TRIGGER trg_enforce_order_status_transition/);

    const adminOrderSvc = read('src/features/admin/services/admin-order-service.ts');
    assert.match(adminOrderSvc, /CONFIRMED:\s*\['PROCESSING',\s*'CANCELLED'\]/);
    assert.match(adminOrderSvc, /SHIPPED:\s*\['OUT_FOR_DELIVERY',\s*'DELIVERY_FAILED'\]/);
  });

  it('GAP 4: implements non-destructive 7-day order archival RPC with unresolved request check and RBAC', () => {
    assert.match(migrationSql, /ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ/);
    assert.match(migrationSql, /ADD COLUMN IF NOT EXISTS archived_by UUID/);
    assert.match(migrationSql, /ADD COLUMN IF NOT EXISTS archive_reason TEXT/);
    assert.match(migrationSql, /interval '7 days'/);
    assert.match(migrationSql, /status NOT IN \('COMPLETED', 'REJECTED', 'CANCELLED'\)/);
    assert.match(migrationSql, /status IN \('REQUESTED', 'PROCESSING'\)/);
    assert.match(migrationSql, /REVOKE ALL ON FUNCTION public\.archive_order\(UUID, TEXT\) FROM PUBLIC, anon/);
    assert.doesNotMatch(migrationSql, /DELETE FROM public\.orders|DELETE FROM public\.invoices|DELETE FROM public\.refund_transactions/i);

    const adminOrderSvc = read('src/features/admin/services/admin-order-service.ts');
    assert.match(adminOrderSvc, /export async function archiveAdminOrder/);
    assert.match(adminOrderSvc, /\.is\('archived_at', null\)/);
  });

  it('GAP 6: keeps shipping label available from CONFIRMED through DELIVERED and keeps QR free of internal UUIDs/PII', () => {
    const orderPage = read('src/app/admin/orders/[id]/page.tsx');
    const labelPage = read('src/app/admin/orders/[id]/label/page.tsx');
    assert.match(orderPage, /'CONFIRMED',[\s\S]*?'DELIVERED'/);
    assert.match(labelPage, /'CONFIRMED',[\s\S]*?'DELIVERED'/);
    assert.match(labelPage, /\$\{origin\}\/track-order\?token=\$\{encodeURIComponent\(qrToken\)\}/);
    assert.doesNotMatch(labelPage, /[?&](phone|mobile|orderId|id)=/);
  });

  it('GAP 7: evaluates multi-item return & exchange eligibility accurately', () => {
    // Mixed order: Item A completed & refunded, Item B untouched & eligible
    const mixed = evaluateOrderItemsEligibility({
      orderStatus: 'DELIVERED',
      withinReturnWindow: true,
      items: [
        { sku: 'SKU-A', selectedSize: 'M', quantity: 1 },
        { sku: 'SKU-B', selectedSize: 'L', quantity: 1 },
      ],
      requests: [
        {
          id: 'req-1',
          requestType: 'RETURN',
          status: 'COMPLETED',
          refundAmount: 1200,
          items: [{ sku: 'SKU-A', selectedSize: 'M', quantity: 1 }],
        },
      ],
      refunds: [{ orderRequestId: 'req-1', status: 'SUCCESSFUL', amount: 1200 }],
    });
    assert.equal(mixed.items[0].eligibleForReturn, false);
    assert.equal(mixed.items[0].eligibleForExchange, false);
    assert.equal(mixed.items[1].eligibleForReturn, true);
    assert.equal(mixed.items[1].eligibleForExchange, true);
    assert.equal(mixed.anyEligible, true);
    assert.equal(mixed.allLocked, false);

    // Partial refund on qty 2 keeps item eligible for remaining qty
    const partial = evaluateOrderItemsEligibility({
      orderStatus: 'DELIVERED',
      withinReturnWindow: true,
      items: [{ sku: 'SKU-A', selectedSize: 'M', quantity: 2 }],
      requests: [
        {
          id: 'req-2',
          requestType: 'RETURN',
          status: 'COMPLETED',
          refundAmount: 500,
          items: [{ sku: 'SKU-A', selectedSize: 'M', quantity: 1 }],
        },
      ],
      refunds: [{ orderRequestId: 'req-2', status: 'SUCCESSFUL', amount: 500 }],
    });
    assert.equal(partial.items[0].eligibleForReturn, true);

    // Completed exchange blocks duplicate requests
    const exchanged = evaluateOrderItemsEligibility({
      orderStatus: 'DELIVERED',
      withinReturnWindow: true,
      items: [{ sku: 'SKU-C', selectedSize: 'S', quantity: 1 }],
      requests: [
        {
          id: 'req-3',
          requestType: 'EXCHANGE',
          status: 'COMPLETED',
          refundAmount: 0,
          items: [{ sku: 'SKU-C', selectedSize: 'S', quantity: 1 }],
        },
      ],
      refunds: [],
    });
    assert.equal(exchanged.items[0].eligibleForReturn, false);
    assert.equal(exchanged.items[0].eligibleForExchange, false);
    assert.equal(exchanged.allLocked, true);

    // Pending refund / unresolved request blocks duplicates
    const pending = evaluateOrderItemsEligibility({
      orderStatus: 'DELIVERED',
      withinReturnWindow: true,
      items: [{ sku: 'SKU-D', selectedSize: 'M', quantity: 1 }],
      requests: [
        {
          id: 'req-4',
          requestType: 'RETURN',
          status: 'PROCESSING',
          refundAmount: 800,
          items: [{ sku: 'SKU-D', selectedSize: 'M', quantity: 1 }],
        },
      ],
      refunds: [],
    });
    assert.equal(pending.items[0].eligibleForReturn, false);
    assert.equal(pending.allLocked, true);
  });
});
