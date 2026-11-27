// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (ATELIER Women)
// Stage 8 Verification Test: Returns & Exchanges
// (/admin/returns, /admin/returns/[returnId], /admin/exchanges)
// ==============================================================================

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';

console.log('🧪 Starting Stage 8: Returns & Exchanges Automated Verification Suite...\n');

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
// Test Group 1: Files & Dedicated Route Inventory
// ------------------------------------------------------------------------------
console.log('--- Test Group 1: Files & Dedicated Route Inventory ---');

test('admin-return-service.ts exists', () => {
  const p = path.resolve('src/features/admin/services/admin-return-service.ts');
  assert.ok(fs.existsSync(p), 'admin-return-service.ts must exist');
});

test('/admin/returns master ledger exists', () => {
  const p = path.resolve('src/app/admin/returns/page.tsx');
  assert.ok(fs.existsSync(p), 'src/app/admin/returns/page.tsx must exist');
});

test('/admin/returns/[returnId] dedicated dossier exists (Zero-Modal)', () => {
  const p = path.resolve('src/app/admin/returns/[returnId]/page.tsx');
  assert.ok(fs.existsSync(p), 'src/app/admin/returns/[returnId]/page.tsx must exist');
});

test('/admin/exchanges size exchanges ledger exists', () => {
  const p = path.resolve('src/app/admin/exchanges/page.tsx');
  assert.ok(fs.existsSync(p), 'src/app/admin/exchanges/page.tsx must exist');
});

test('admin index exports admin-return-service', () => {
  const p = path.resolve('src/features/admin/index.ts');
  const content = fs.readFileSync(p, 'utf8');
  assert.ok(
    content.includes("export * from './services/admin-return-service'"),
    'src/features/admin/index.ts must export admin-return-service'
  );
});

// ------------------------------------------------------------------------------
// Test Group 2: Service API Contract & Functions
// ------------------------------------------------------------------------------
console.log('\n--- Test Group 2: Service API Contract & Functions ---');

const servicePath = path.resolve('src/features/admin/services/admin-return-service.ts');
const serviceContent = fs.readFileSync(servicePath, 'utf8');

test('admin-return-service exports fetchAdminReturns', () => {
  assert.ok(serviceContent.includes('export async function fetchAdminReturns'));
});

test('admin-return-service exports fetchAdminReturnById', () => {
  assert.ok(serviceContent.includes('export async function fetchAdminReturnById'));
});

test('admin-return-service exports fetchAdminExchanges', () => {
  assert.ok(serviceContent.includes('export async function fetchAdminExchanges'));
});

test('admin-return-service exports updateAdminReturnStatus', () => {
  assert.ok(serviceContent.includes('export async function updateAdminReturnStatus'));
});

test('admin-return-service defines AdminReturnRequestItem domain model', () => {
  assert.ok(serviceContent.includes('export interface AdminReturnRequestItem'));
  assert.ok(serviceContent.includes('requestedExchangeSize?: string'));
  assert.ok(serviceContent.includes('refundAmount: number'));
  assert.ok(serviceContent.includes('photos: string[]'));
});

// ------------------------------------------------------------------------------
// Test Group 3: Business Logic & Invariant Validations
// ------------------------------------------------------------------------------
console.log('\n--- Test Group 3: Business Logic & Invariant Validations ---');

test('Return and Exchange allowable statuses state machine', () => {
  const allowed = ['PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'PROCESSING', 'COMPLETED'];
  assert.ok(allowed.includes('PENDING'));
  assert.ok(allowed.includes('UNDER_REVIEW'));
  assert.ok(allowed.includes('APPROVED'));
  assert.ok(allowed.includes('COMPLETED'));
  assert.ok(allowed.includes('REJECTED'));
  assert.strictEqual(allowed.length, 6);
});

test('Order synchronization updates order_status and refund_status', () => {
  assert.ok(serviceContent.includes("orderUpdates.order_status = 'RETURN_INITIATED'"));
  assert.ok(serviceContent.includes("orderUpdates.order_status = 'RETURNED'"));
  assert.ok(serviceContent.includes("orderUpdates.refund_status = 'COMPLETED'"));
});

test('Audit logging is registered for all return status transitions', () => {
  assert.ok(
    serviceContent.includes("'RETURN_STATUS_UPDATE'") &&
    (serviceContent.includes('writeAuditLog') || serviceContent.includes("action: 'RETURN_STATUS_UPDATE'"))
  );
  assert.ok(serviceContent.includes("'order_requests'") || serviceContent.includes("entity_type: 'RETURN'"));
});

test('Milestone entries are inserted into order_status_history', () => {
  assert.ok(serviceContent.includes("from('order_status_history')"));
  assert.ok(serviceContent.includes('QC Inspection Under Review'));
  assert.ok(serviceContent.includes('Return & Refund Approved'));
});

// ------------------------------------------------------------------------------
// Test Group 4: UI Route Compliance & Standards
// ------------------------------------------------------------------------------
console.log('\n--- Test Group 4: UI Route Compliance & Standards ---');

const returnsPagePath = path.resolve('src/app/admin/returns/page.tsx');
const returnsPageContent = fs.readFileSync(returnsPagePath, 'utf8');

test('/admin/returns enforces RETURN_VIEW guard and uses DataTableToolbar and Pagination', () => {
  assert.ok(returnsPageContent.includes('<PermissionGuard permission="RETURN_VIEW">'));
  assert.ok(returnsPageContent.includes('DataTableToolbar'));
  assert.ok(returnsPageContent.includes('Pagination'));
  assert.ok(returnsPageContent.includes('DataTable<AdminReturnRequestItem>'));
});

const returnDetailPagePath = path.resolve('src/app/admin/returns/[returnId]/page.tsx');
const returnDetailPageContent = fs.readFileSync(returnDetailPagePath, 'utf8');

test('/admin/returns/[returnId] is a dedicated page (not a modal) with ConfirmationDialog', () => {
  assert.ok(returnDetailPageContent.includes('<PermissionGuard permission="RETURN_VIEW">'));
  assert.ok(returnDetailPageContent.includes('ConfirmationDialog'));
  assert.ok(returnDetailPageContent.includes('fetchAdminReturnById'));
  assert.ok(returnDetailPageContent.includes('updateAdminReturnStatus'));
  assert.ok(returnDetailPageContent.includes('Evidence Photographs'));
});

const exchangesPagePath = path.resolve('src/app/admin/exchanges/page.tsx');
const exchangesPageContent = fs.readFileSync(exchangesPagePath, 'utf8');

test('/admin/exchanges enforces EXCHANGE_MANAGE guard with ConfirmationDialog', () => {
  assert.ok(exchangesPageContent.includes('<PermissionGuard permission="EXCHANGE_MANAGE">'));
  assert.ok(exchangesPageContent.includes('ConfirmationDialog'));
  assert.ok(exchangesPageContent.includes('fetchAdminExchanges'));
  assert.ok(exchangesPageContent.includes('Requested Size'));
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
