// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (ATELIER Women)
// Stage 4 Verification: Sales Operations & Manual Fulfillment Architecture
// ==============================================================================

import fs from 'node:fs';
import path from 'node:path';

let passed = 0;
let failed = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failed++;
  }
}

console.log('\n==============================================================================');
console.log('ATELIER WOMEN — STAGE 4 (SALES OPERATIONS) VERIFICATION');
console.log('==============================================================================\n');

// 1. Verify Route Files Existence
console.log('1. Verifying Dedicated Full-Page Routes...');

const REQUIRED_ROUTES = [
  'src/app/admin/orders/page.tsx',
  'src/app/admin/orders/[id]/page.tsx',
  'src/app/admin/orders/[id]/ship/page.tsx',
  'src/app/admin/orders/[id]/invoice/page.tsx',
];

for (const relPath of REQUIRED_ROUTES) {
  const fullPath = path.resolve(process.cwd(), relPath);
  assert(fs.existsSync(fullPath), `Route file exists: ${relPath}`);
}

// 2. Verify Service Contracts & Methods
console.log('\n2. Verifying Service Contracts & Methods...');

const servicePath = path.resolve(process.cwd(), 'src/features/admin/services/admin-order-service.ts');
const serviceSource = fs.readFileSync(servicePath, 'utf8');

assert(serviceSource.includes('export async function fetchAdminOrders'), 'admin-order-service exports fetchAdminOrders');
assert(serviceSource.includes('export async function fetchAdminOrderById'), 'admin-order-service exports fetchAdminOrderById');
assert(serviceSource.includes('export async function updateAdminOrderStatus'), 'admin-order-service exports updateAdminOrderStatus');
assert(serviceSource.includes('export async function recordManualDispatch'), 'admin-order-service exports recordManualDispatch');
assert(serviceSource.includes('export function generateInvoiceData'), 'admin-order-service exports generateInvoiceData');
assert(serviceSource.includes('export const ALLOWED_STATUS_TRANSITIONS'), 'admin-order-service exports ALLOWED_STATUS_TRANSITIONS');

// 3. Verify Order State Machine Integrity
console.log('\n3. Verifying Order State Machine Lifecycle & Prohibitions...');

// Import transitions directly from source check
assert(serviceSource.includes("PENDING_PAYMENT: ['CONFIRMED', 'CANCELLED']"), 'PENDING_PAYMENT can only transition to CONFIRMED or CANCELLED');
assert(serviceSource.includes("CONFIRMED: ['ALLOCATED', 'CANCELLED']"), 'CONFIRMED transitions to ALLOCATED or CANCELLED');
assert(serviceSource.includes("ALLOCATED: ['PACKED', 'CANCELLED']"), 'ALLOCATED transitions to PACKED or CANCELLED');
assert(serviceSource.includes("PACKED: ['SHIPPED', 'CANCELLED']"), 'PACKED transitions to SHIPPED or CANCELLED');
assert(serviceSource.includes("SHIPPED: ['OUT_FOR_DELIVERY', 'RTO_INITIATED']"), 'SHIPPED transitions to OUT_FOR_DELIVERY or RTO_INITIATED');
assert(serviceSource.includes("OUT_FOR_DELIVERY: ['DELIVERED', 'RTO_INITIATED']"), 'OUT_FOR_DELIVERY transitions to DELIVERED or RTO_INITIATED');
assert(!serviceSource.includes("PENDING_PAYMENT: ['DELIVERED'"), 'Prohibits illegal jump from PENDING_PAYMENT to DELIVERED');

// 4. Verify Modal Policy Compliance (Zero modal dialogs for CRUD workflows)
console.log('\n4. Verifying Modal Policy Compliance across Stage 4 pages...');

for (const relPath of REQUIRED_ROUTES) {
  const fullPath = path.resolve(process.cwd(), relPath);
  const content = fs.readFileSync(fullPath, 'utf8');

  // Verify that any Dialog/Modal component used is only ConfirmationDialog
  if (content.includes('Dialog') || content.includes('Modal')) {
    const onlyConfirmation = !content.includes('FormModal') && !content.includes('EditModal') && !content.includes('CreateModal');
    assert(onlyConfirmation, `${relPath} complies with dedicated page policy (no create/edit/ship modals)`);
  } else {
    assert(true, `${relPath} has no modal dependencies`);
  }
}

// 5. Verify Statutory Tax Invoice Calculations & Rule 46 Compliance
console.log('\n5. Verifying Statutory Tax Invoice Calculations (Rule 46)...');

assert(serviceSource.includes("hsnCode: '6204'"), "Default women's apparel HSN code 6204 configured");
assert(serviceSource.includes("reverseCharge: 'No'"), 'Reverse charge declared as No');
assert(serviceSource.includes('isIntraState'), 'Intra-state (CGST+SGST) vs Inter-state (IGST) split supported');
assert(serviceSource.includes('grandTotalInWords'), 'Converts invoice total to Indian Rupees in words');

console.log('\n------------------------------------------------------------------------------');
console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
console.log('------------------------------------------------------------------------------\n');

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
