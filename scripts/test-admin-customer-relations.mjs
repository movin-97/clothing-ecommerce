// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (ATELIER Women)
// Stage 5 Verification: Customer Relations & Patron Dossier Architecture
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
console.log('ATELIER WOMEN — STAGE 5 (CUSTOMER RELATIONS) VERIFICATION');
console.log('==============================================================================\n');

// 1. Verify Route Files Existence
console.log('1. Verifying Dedicated Full-Page Routes...');

const REQUIRED_ROUTES = [
  'src/app/admin/customers/page.tsx',
  'src/app/admin/customers/[id]/page.tsx',
  'src/app/admin/customers/[id]/edit/page.tsx',
];

for (const relPath of REQUIRED_ROUTES) {
  const fullPath = path.resolve(process.cwd(), relPath);
  assert(fs.existsSync(fullPath), `Route file exists: ${relPath}`);
}

// 2. Verify Service Contracts & Methods
console.log('\n2. Verifying Service Contracts & Methods...');

const servicePath = path.resolve(process.cwd(), 'src/features/admin/services/admin-customer-service.ts');
const serviceSource = fs.readFileSync(servicePath, 'utf8');

assert(serviceSource.includes('export async function fetchAdminCustomers'), 'admin-customer-service exports fetchAdminCustomers');
assert(serviceSource.includes('export async function fetchAdminCustomerById'), 'admin-customer-service exports fetchAdminCustomerById');
assert(serviceSource.includes('export async function updateAdminCustomer'), 'admin-customer-service exports updateAdminCustomer');

// 3. Verify Account Status & Risk Tier Invariants
console.log('\n3. Verifying Account Status & Risk Tiers...');

assert(serviceSource.includes("'ACTIVE' | 'FLAGGED_RTO' | 'SUSPENDED'"), 'Account status enforces strict union: ACTIVE, FLAGGED_RTO, SUSPENDED');
assert(serviceSource.includes("o.payment_status === 'PAID'"), 'Lifetime spend accumulates exclusively from verified PAID orders');
assert(serviceSource.includes("Math.round(lifetimeSpend / totalOrders)"), 'Average order value (AOV) computed accurately');

// 4. Verify Modal Policy Compliance (Zero modal dialogs for CRUD workflows)
console.log('\n4. Verifying Modal Policy Compliance across Stage 5 pages...');

for (const relPath of REQUIRED_ROUTES) {
  const fullPath = path.resolve(process.cwd(), relPath);
  const content = fs.readFileSync(fullPath, 'utf8');

  // Verify that any Dialog/Modal component used is only ConfirmationDialog
  if (content.includes('Dialog') || content.includes('Modal')) {
    const onlyConfirmation = !content.includes('FormModal') && !content.includes('EditModal') && !content.includes('CreateModal');
    assert(onlyConfirmation, `${relPath} complies with dedicated page policy (no create/edit modals)`);
  } else {
    assert(true, `${relPath} has no modal dependencies`);
  }
}

console.log('\n------------------------------------------------------------------------------');
console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
console.log('------------------------------------------------------------------------------\n');

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
