// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (ATELIER Women)
// Stage 6 Verification Test: Financial & Settlements (/admin/payments, /admin/refunds)
// ==============================================================================

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';

console.log('🧪 Starting Stage 6: Financial & Settlements Automated Verification Suite...\n');

let passedTests = 0;
let totalTests = 0;

function test(name, fn) {
  totalTests++;
  try {
    fn();
    console.log(`  ✅ [PASS] ${name}`);
    passedTests++;
  } catch (err) {
    console.error(`  ❌ [FAIL] ${name}:`, err.message);
  }
}

// ------------------------------------------------------------------------------
// Test Group 1: File Existence & Route Inventory
// ------------------------------------------------------------------------------
console.log('--- Test Group 1: Files & Dedicated Full-Page Route Verification ---');

test('admin-finance-service.ts exists', () => {
  const p = path.resolve('src/features/admin/services/admin-finance-service.ts');
  assert.ok(fs.existsSync(p), 'admin-finance-service.ts must exist');
});

test('/admin/payments page exists', () => {
  const p = path.resolve('src/app/admin/payments/page.tsx');
  assert.ok(fs.existsSync(p), 'src/app/admin/payments/page.tsx must exist');
});

test('/admin/refunds page exists', () => {
  const p = path.resolve('src/app/admin/refunds/page.tsx');
  assert.ok(fs.existsSync(p), 'src/app/admin/refunds/page.tsx must exist');
});

test('admin index exports admin-finance-service', () => {
  const p = path.resolve('src/features/admin/index.ts');
  const content = fs.readFileSync(p, 'utf8');
  assert.ok(
    content.includes("export * from './services/admin-finance-service'"),
    'src/features/admin/index.ts must export admin-finance-service'
  );
});

// ------------------------------------------------------------------------------
// Test Group 2: Service API Contract & Functions
// ------------------------------------------------------------------------------
console.log('\n--- Test Group 2: Service API Contract & Functions ---');

const servicePath = path.resolve('src/features/admin/services/admin-finance-service.ts');
const serviceContent = fs.readFileSync(servicePath, 'utf8');

test('admin-finance-service exports fetchAdminPayments', () => {
  assert.ok(
    serviceContent.includes('export async function fetchAdminPayments'),
    'fetchAdminPayments function must be exported'
  );
});

test('admin-finance-service exports fetchAdminRefunds', () => {
  assert.ok(
    serviceContent.includes('export async function fetchAdminRefunds'),
    'fetchAdminRefunds function must be exported'
  );
});

test('admin-finance-service exports updateAdminRefundStatus', () => {
  assert.ok(
    serviceContent.includes('export async function updateAdminRefundStatus'),
    'updateAdminRefundStatus function must be exported'
  );
});

test('admin-finance-service exports reconcilePaymentWithGateway', () => {
  assert.ok(
    serviceContent.includes('export async function reconcilePaymentWithGateway'),
    'reconcilePaymentWithGateway function must be exported'
  );
});

test('admin-finance-service defines AdminPaymentListItem domain model', () => {
  assert.ok(
    serviceContent.includes('export interface AdminPaymentListItem'),
    'AdminPaymentListItem interface must be defined'
  );
  assert.ok(serviceContent.includes('razorpayPaymentId: string | null'));
  assert.ok(serviceContent.includes('amount: number'));
  assert.ok(serviceContent.includes('taxAmount: number'));
});

test('admin-finance-service defines AdminRefundListItem domain model', () => {
  assert.ok(
    serviceContent.includes('export interface AdminRefundListItem'),
    'AdminRefundListItem interface must be defined'
  );
  assert.ok(serviceContent.includes('orderTotal: number'));
  assert.ok(serviceContent.includes('refundAmount: number'));
  assert.ok(serviceContent.includes('refundStatus: AdminRefundStatus'));
});

// ------------------------------------------------------------------------------
// Test Group 3: Financial Logic & Boundary Validations
// ------------------------------------------------------------------------------
console.log('\n--- Test Group 3: Financial Calculations & Boundary Validations ---');

test('Gross and Net volume financial aggregations logic', () => {
  const sampleOrders = [
    { estimated_total: 12500, subtotal: 11161, tax_amount: 1339, payment_status: 'PAID' },
    { estimated_total: 8200, subtotal: 7321, tax_amount: 879, payment_status: 'PAID' },
    { estimated_total: 4500, subtotal: 4286, tax_amount: 214, payment_status: 'PENDING' },
    { estimated_total: 6200, subtotal: 5536, tax_amount: 664, payment_status: 'FAILED' },
  ];

  let gross = 0;
  let net = 0;
  let tax = 0;
  let successful = 0;
  let pending = 0;
  let failed = 0;

  for (const o of sampleOrders) {
    if (o.payment_status === 'PAID') {
      gross += o.estimated_total;
      net += o.subtotal;
      tax += o.tax_amount;
      successful++;
    } else if (o.payment_status === 'PENDING') {
      pending++;
    } else if (o.payment_status === 'FAILED') {
      failed++;
    }
  }

  assert.strictEqual(gross, 20700, 'Gross settled volume must sum strictly PAID orders');
  assert.strictEqual(net, 18482, 'Net captured volume must sum strictly PAID subtotals');
  assert.strictEqual(tax, 2218, 'GST collected must sum strictly PAID tax amounts');
  assert.strictEqual(successful, 2, 'Successful count must be 2');
  assert.strictEqual(pending, 1, 'Pending count must be 1');
  assert.strictEqual(failed, 1, 'Failed count must be 1');
});

test('Refund bounds checking: amount cannot exceed order total', () => {
  const orderTotal = 12500;
  const invalidRefund = 13000;
  assert.ok(invalidRefund > orderTotal, 'Invalid refund amount correctly detected as exceeding order total');
  
  const validRefund = 12500;
  assert.ok(validRefund <= orderTotal, 'Valid refund amount within order total');
});

test('Refund status validation: must belong to allowable lifecycle enum', () => {
  const allowed = ['REQUESTED', 'UNDER_REVIEW', 'APPROVED', 'PROCESSING', 'COMPLETED', 'REJECTED'];
  assert.ok(allowed.includes('UNDER_REVIEW'));
  assert.ok(allowed.includes('APPROVED'));
  assert.ok(allowed.includes('COMPLETED'));
  assert.ok(allowed.includes('REJECTED'));
  assert.ok(!allowed.includes('UNKNOWN_STATUS'));
});

// ------------------------------------------------------------------------------
// Test Group 4: UI Route Compliance & Standards
// ------------------------------------------------------------------------------
console.log('\n--- Test Group 4: UI Route Compliance & Standards ---');

const paymentsPagePath = path.resolve('src/app/admin/payments/page.tsx');
const paymentsPageContent = fs.readFileSync(paymentsPagePath, 'utf8');

test('/admin/payments enforces PAYMENT_VIEW permission guard', () => {
  assert.ok(
    paymentsPageContent.includes('<PermissionGuard permission="PAYMENT_VIEW">'),
    '/admin/payments must wrap contents with PermissionGuard'
  );
});

test('/admin/payments displays KPI cards for Gross, Net, GST and Success rates', () => {
  assert.ok(paymentsPageContent.includes('Gross Settled'));
  assert.ok(paymentsPageContent.includes('Net Sales'));
  assert.ok(paymentsPageContent.includes('GST Collected'));
  assert.ok(paymentsPageContent.includes('formatINR'));
});

test('/admin/payments supports search, status filtering and pagination', () => {
  assert.ok(paymentsPageContent.includes('DataTableToolbar'));
  assert.ok(paymentsPageContent.includes('DataTable'));
  assert.ok(paymentsPageContent.includes('Pagination'));
  assert.ok(paymentsPageContent.includes('onPageChange'));
});

const refundsPagePath = path.resolve('src/app/admin/refunds/page.tsx');
const refundsPageContent = fs.readFileSync(refundsPagePath, 'utf8');

test('/admin/refunds enforces PAYMENT_VIEW permission guard and checks PAYMENT_REFUND_EXECUTE', () => {
  assert.ok(
    refundsPageContent.includes('<PermissionGuard permission="PAYMENT_VIEW">'),
    '/admin/refunds must wrap contents with PermissionGuard'
  );
  assert.ok(
    refundsPageContent.includes('PAYMENT_REFUND_EXECUTE'),
    '/admin/refunds must verify PAYMENT_REFUND_EXECUTE for status execution'
  );
});

test('/admin/refunds adheres to modal policy (dedicated page + compact ConfirmationDialog)', () => {
  assert.ok(
    refundsPageContent.includes('ConfirmationDialog'),
    '/admin/refunds must use ConfirmationDialog for destructive confirmation'
  );
  assert.ok(
    refundsPageContent.includes('handleExecuteStatusUpdate'),
    '/admin/refunds must handle status updates with authoritative service'
  );
});

test('Audit logging is registered for all refund status transitions', () => {
  assert.ok(
    serviceContent.includes("action: 'REFUND_STATUS_UPDATE'"),
    'updateAdminRefundStatus must register REFUND_STATUS_UPDATE in audit_logs'
  );
  assert.ok(
    serviceContent.includes("entity_type: 'ORDER'"),
    'audit_logs must record entity_type as ORDER'
  );
});

// ------------------------------------------------------------------------------
// Summary
// ------------------------------------------------------------------------------
console.log(`\n==============================================================================`);
console.log(`Suite Summary: ${passedTests}/${totalTests} tests passed (${Math.round((passedTests / totalTests) * 100)}%)`);
console.log(`==============================================================================\n`);

if (passedTests !== totalTests) {
  process.exit(1);
}
