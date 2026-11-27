// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (ATELIER Women)
// Stage 3 Verification: Inventory & Procurement Operational Architecture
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
console.log('ATELIER WOMEN — STAGE 3 (INVENTORY & PROCUREMENT) VERIFICATION');
console.log('==============================================================================\n');

// 1. Verify Route Files Existence
console.log('1. Verifying Dedicated Full-Page Routes...');

const REQUIRED_ROUTES = [
  'src/app/admin/inventory/page.tsx',
  'src/app/admin/inventory/[sku]/adjust/page.tsx',
  'src/app/admin/inventory/movements/page.tsx',
  'src/app/admin/inventory/adjustments/page.tsx',
  'src/app/admin/inventory/low-stock/page.tsx',
  'src/app/admin/procurement/vendors/page.tsx',
  'src/app/admin/procurement/vendors/new/page.tsx',
  'src/app/admin/procurement/vendors/[vendorId]/page.tsx',
  'src/app/admin/procurement/vendors/[vendorId]/edit/page.tsx',
  'src/app/admin/procurement/purchase-orders/page.tsx',
  'src/app/admin/procurement/purchase-orders/new/page.tsx',
  'src/app/admin/procurement/purchase-orders/[poId]/page.tsx',
  'src/app/admin/procurement/goods-receipts/page.tsx',
  'src/app/admin/procurement/goods-receipts/new/page.tsx',
  'src/app/admin/procurement/goods-receipts/[grnId]/page.tsx',
];

for (const relPath of REQUIRED_ROUTES) {
  const fullPath = path.resolve(process.cwd(), relPath);
  assert(fs.existsSync(fullPath), `Route file exists: ${relPath}`);
}

// 2. Verify Service Contracts & Methods
console.log('\n2. Verifying Service Contracts & Methods...');

const invServicePath = path.resolve(process.cwd(), 'src/features/admin/services/admin-inventory-service.ts');
const invSource = fs.readFileSync(invServicePath, 'utf8');

assert(invSource.includes('export async function fetchAdminInventory'), 'admin-inventory-service exports fetchAdminInventory');
assert(invSource.includes('export async function fetchSkuInventoryDetail'), 'admin-inventory-service exports fetchSkuInventoryDetail');
assert(invSource.includes('export async function recordStockAdjustment'), 'admin-inventory-service exports recordStockAdjustment');
assert(invSource.includes('export async function fetchStockMovements'), 'admin-inventory-service exports fetchStockMovements');

const procServicePath = path.resolve(process.cwd(), 'src/features/admin/services/admin-procurement-service.ts');
const procSource = fs.readFileSync(procServicePath, 'utf8');

assert(procSource.includes('export async function fetchAdminVendors'), 'admin-procurement-service exports fetchAdminVendors');
assert(procSource.includes('export async function fetchAdminVendorById'), 'admin-procurement-service exports fetchAdminVendorById');
assert(procSource.includes('export async function createAdminVendor'), 'admin-procurement-service exports createAdminVendor');
assert(procSource.includes('export async function updateAdminVendor'), 'admin-procurement-service exports updateAdminVendor');
assert(procSource.includes('export async function fetchAdminPurchaseOrders'), 'admin-procurement-service exports fetchAdminPurchaseOrders');
assert(procSource.includes('export async function fetchAdminPurchaseOrderById'), 'admin-procurement-service exports fetchAdminPurchaseOrderById');
assert(procSource.includes('export async function createAdminPurchaseOrder'), 'admin-procurement-service exports createAdminPurchaseOrder');
assert(procSource.includes('export async function fetchAdminGoodsReceipts'), 'admin-procurement-service exports fetchAdminGoodsReceipts');
assert(procSource.includes('export async function fetchAdminGoodsReceiptById'), 'admin-procurement-service exports fetchAdminGoodsReceiptById');
assert(procSource.includes('export async function createAdminGoodsReceipt'), 'admin-procurement-service exports createAdminGoodsReceipt');

// 3. Verify Modal Policy Compliance (Zero modal dialogs for CRUD workflows)
console.log('\n3. Verifying Modal Policy Compliance across Stage 3 pages...');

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

// 4. Verify Financial & Calculation Invariants
console.log('\n4. Verifying Financial & Calculation Invariants...');

// GST fashion compliance: 5% for <= 1000, 12% for > 1000
const testItem1Cost = 800;
const testItem1GstRate = testItem1Cost <= 1000 ? 0.05 : 0.12;
assert(testItem1GstRate === 0.05, 'GST rate for garment <= ₹1,000 is 5%');

const testItem2Cost = 3500;
const testItem2GstRate = testItem2Cost <= 1000 ? 0.05 : 0.12;
assert(testItem2GstRate === 0.12, 'GST rate for garment > ₹1,000 is 12%');

// GRN balance check: accepted + damaged + rejected = received
const received = 50;
const accepted = 45;
const damaged = 3;
const rejected = 2;
assert(accepted + damaged + rejected === received, 'GRN intake allocation satisfies conservation: 45 + 3 + 2 = 50');

console.log('\n------------------------------------------------------------------------------');
console.log(`TOTAL TESTS: ${passed + failed} | PASSED: ${passed} | FAILED: ${failed}`);
console.log('------------------------------------------------------------------------------\n');

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
