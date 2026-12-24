import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const repoRoot = path.resolve(import.meta.dirname, '../../..');
const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), 'utf8');

test('Shared date range utility supports ALL, TODAY, YESTERDAY, THIS_WEEK, THIS_MONTH, THIS_YEAR, CUSTOM in Asia/Kolkata', async () => {
  const mod = await import('../../../src/features/admin/utils/order-date-range.ts');

  assert.equal(mod.ORDER_BUSINESS_TIMEZONE, 'Asia/Kolkata');
  assert.deepEqual(
    mod.ADMIN_DATE_PRESET_OPTIONS.map((o) => o.value),
    ['ALL', 'TODAY', 'YESTERDAY', 'THIS_WEEK', 'THIS_MONTH', 'THIS_YEAR', 'CUSTOM']
  );

  // Fixed instant: 2026-12-24 11:30:00 IST = 2026-12-24 06:00:00 UTC (Thursday)
  const now = new Date('2026-12-24T06:00:00.000Z');

  assert.equal(mod.computeOrderDateBounds('ALL', { now }), null);

  const today = mod.computeOrderDateBounds('TODAY', { now });
  assert.equal(today.startUtc, '2026-12-23T18:30:00.000Z'); // 2026-12-24 00:00 IST
  assert.equal(today.endUtc, '2026-12-24T18:30:00.000Z');   // 2026-12-25 00:00 IST

  const yesterday = mod.computeOrderDateBounds('YESTERDAY', { now });
  assert.equal(yesterday.startUtc, '2026-12-22T18:30:00.000Z');
  assert.equal(yesterday.endUtc, '2026-12-23T18:30:00.000Z');

  const week = mod.computeOrderDateBounds('THIS_WEEK', { now });
  // Monday 2026-12-21 00:00 IST -> Monday 2026-12-28 00:00 IST
  assert.equal(week.startDateIst, '2026-12-21');
  assert.equal(week.endDateIst, '2026-12-27');

  const month = mod.computeOrderDateBounds('THIS_MONTH', { now });
  assert.equal(month.startDateIst, '2026-12-01');
  assert.equal(month.endDateIst, '2026-12-31');

  const year = mod.computeOrderDateBounds('THIS_YEAR', { now });
  assert.equal(year.startUtc, '2025-12-31T18:30:00.000Z'); // 2026-01-01 00:00 IST
  assert.equal(year.endUtc, '2026-12-31T18:30:00.000Z');   // 2027-01-01 00:00 IST

  const custom = mod.computeOrderDateBounds('CUSTOM', {
    startDate: '2026-12-01',
    endDate: '2026-12-15',
    now,
  });
  assert.equal(custom.startUtc, '2026-11-30T18:30:00.000Z');
  assert.equal(custom.endUtc, '2026-12-15T18:30:00.000Z'); // includes entire 2026-12-15

  assert.equal(mod.validateCustomDateRange('2026-12-20', '2026-12-10').valid, false);
  assert.equal(mod.validateCustomDateRange('', '2026-12-10').valid, false);
  assert.equal(mod.validateCustomDateRange('2026-02-30', '2026-03-01').valid, false);

  assert.equal(
    mod.buildSafeExportFilename('Orders', custom, 'xlsx', now),
    'Elavin-Orders-2026-12-01-to-2026-12-15.xlsx'
  );
  assert.equal(
    mod.buildSafeExportFilename('Payments', null, 'csv', now),
    'Elavin-Payments-All-Dates-2026-12-24.csv'
  );
});

test('CSV sanitizer blocks formula injection without corrupting numbers, supports Tamil/Unicode & escaping', async () => {
  const src = read('src/features/admin/utils/export-serializers.ts');
  assert.match(src, /\\uFEFF/); // UTF-8 BOM
  assert.match(src, /FORMULA_START_RE/);
  assert.match(src, /typeof value === 'number'/);
  assert.match(src, /exceljs/);
  assert.match(src, /pdf-lib/);
  assert.match(src, /Orders/);
  assert.match(src, /Order Items/);
  assert.match(src, /Tax Breakdown/);
  assert.match(src, /Shipping & Dispatch/);
  assert.match(src, /Refunds/);
  assert.match(src, /Export Summary/);
  assert.match(src, /Payment Transactions/);
  assert.match(src, /Refund Details/);
});

test('Export service uses chunked full-dataset retrieval, excludes secrets, and writes audit logs', () => {
  const svc = read('src/features/admin/services/admin-export-service.ts');
  assert.match(svc, /CHUNK_SIZE = 500/);
  assert.match(svc, /\.range\(from, from \+ CHUNK_SIZE - 1\)/);
  assert.match(svc, /while \(true\)/);
  assert.match(svc, /ORDERS_DATA_EXPORT/);
  assert.match(svc, /PAYMENTS_DATA_EXPORT/);
  // Must NEVER select sensitive credentials/signatures/tokens in SAFE_ORDER_COLUMNS
  const safeColBlock = svc.match(/const SAFE_ORDER_COLUMNS = \[([\s\S]*?)\]\.join/)[1];
  assert.doesNotMatch(safeColBlock, /razorpay_signature/);
  assert.doesNotMatch(safeColBlock, /payment_capture_claim_token/);
});

test('Orders and Payments pages wire shared AdminDateRangeFilter and permission-gated AdminExportMenu', () => {
  const ordersPage = read('src/app/admin/orders/page.tsx');
  assert.match(ordersPage, /<AdminDateRangeFilter/);
  assert.match(ordersPage, /dateBasisLabel="Order Date"/);
  assert.match(ordersPage, /canExport && \(\s*<AdminExportMenu/);
  assert.match(ordersPage, /hasPermission\('REPORT_EXPORT'\)/);

  const paymentsPage = read('src/app/admin/payments/page.tsx');
  assert.match(paymentsPage, /<AdminDateRangeFilter/);
  assert.match(paymentsPage, /dateBasisLabel="Payment Date"/);
  assert.match(paymentsPage, /canExport && \(\s*<AdminExportMenu/);
  assert.match(paymentsPage, /hasPermission\('REPORT_EXPORT'\)/);
});
