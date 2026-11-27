// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (ATELIER Women)
// Stage 10 Verification Suite: Settings & Staff Administration
// ==============================================================================

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

let passCount = 0;
let failCount = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  [PASS] ${message}`);
    passCount++;
  } else {
    console.error(`  [FAIL] ${message}`);
    failCount++;
  }
}

console.log('\n================================================================');
console.log('ATELIER WOMEN — STAGE 10: SETTINGS & STAFF VERIFICATION SUITE');
console.log('================================================================\n');

// 1. Verify Core Service & Subnav Files
console.log('--- 1. Service & Subnav Module Existence ---');
const servicePath = path.join(ROOT, 'src/features/admin/services/admin-settings-service.ts');
assert(fs.existsSync(servicePath), 'admin-settings-service.ts exists');

const subnavPath = path.join(ROOT, 'src/features/admin/components/SettingsSubnav.tsx');
assert(fs.existsSync(subnavPath), 'SettingsSubnav.tsx exists');

const indexPath = path.join(ROOT, 'src/features/admin/index.ts');
assert(fs.existsSync(indexPath), 'admin/index.ts exists');

const indexContent = fs.readFileSync(indexPath, 'utf-8');
assert(indexContent.includes("export * from './services/admin-settings-service'"), 'admin-settings-service is exported in admin/index.ts');
assert(indexContent.includes("export * from './components/SettingsSubnav'"), 'SettingsSubnav is exported in admin/index.ts');

// 2. Verify Service Functions & Role Catalog
console.log('\n--- 2. Service Functions & Role Definitions ---');
const serviceContent = fs.readFileSync(servicePath, 'utf-8');
assert(serviceContent.includes('export async function fetchStoreSettings'), 'fetchStoreSettings() defined');
assert(serviceContent.includes('export async function updateStoreSettings'), 'updateStoreSettings() defined');
assert(serviceContent.includes('export async function fetchStaffAccounts'), 'fetchStaffAccounts() defined');
assert(serviceContent.includes('export async function updateStaffRoleAndPermissions'), 'updateStaffRoleAndPermissions() defined');
assert(serviceContent.includes('export async function toggleStaffActiveStatus'), 'toggleStaffActiveStatus() defined');
assert(serviceContent.includes('export async function fetchAuditLogs'), 'fetchAuditLogs() defined');
assert(serviceContent.includes('DEFAULT_GENERAL_SETTINGS'), 'DEFAULT_GENERAL_SETTINGS defined');
assert(serviceContent.includes('DEFAULT_TAX_SETTINGS'), 'DEFAULT_TAX_SETTINGS defined');
assert(serviceContent.includes('DEFAULT_SHIPPING_SETTINGS'), 'DEFAULT_SHIPPING_SETTINGS defined');
assert(serviceContent.includes('DEFAULT_PAYMENT_SETTINGS'), 'DEFAULT_PAYMENT_SETTINGS defined');
assert(serviceContent.includes('ALL_ROLES_CATALOG'), 'ALL_ROLES_CATALOG defined');

// Verify all 9 roles are present
const expectedRoles = [
  'SuperAdmin',
  'ProductManager',
  'InventoryManager',
  'OrderManager',
  'FinanceManager',
  'MarketingManager',
  'ProcurementManager',
  'CustomerSupport',
  'Analyst',
];
for (const r of expectedRoles) {
  assert(serviceContent.includes(`role: '${r}'`), `Role '${r}' defined in ALL_ROLES_CATALOG`);
}

// 3. Verify Dedicated Settings & Staff Pages
console.log('\n--- 3. Dedicated Administration Routes (Zero Modals) ---');
const requiredPages = [
  { file: 'src/app/admin/settings/page.tsx', route: '/admin/settings', perm: 'STORE_SETTINGS_VIEW' },
  { file: 'src/app/admin/settings/general/page.tsx', route: '/admin/settings/general', perm: 'STORE_SETTINGS_VIEW' },
  { file: 'src/app/admin/settings/tax/page.tsx', route: '/admin/settings/tax', perm: 'STORE_SETTINGS_VIEW' },
  { file: 'src/app/admin/settings/shipping/page.tsx', route: '/admin/settings/shipping', perm: 'STORE_SETTINGS_VIEW' },
  { file: 'src/app/admin/settings/payments/page.tsx', route: '/admin/settings/payments', perm: 'STORE_SETTINGS_VIEW' },
  { file: 'src/app/admin/staff/page.tsx', route: '/admin/staff', perm: 'STAFF_VIEW' },
  { file: 'src/app/admin/roles/page.tsx', route: '/admin/roles', perm: 'ROLE_MANAGE' },
  { file: 'src/app/admin/audit-logs/page.tsx', route: '/admin/audit-logs', perm: 'AUDIT_LOG_VIEW' },
];

for (const p of requiredPages) {
  const fullPath = path.join(ROOT, p.file);
  const exists = fs.existsSync(fullPath);
  assert(exists, `Page file exists: ${p.file}`);

  if (exists) {
    const content = fs.readFileSync(fullPath, 'utf-8');
    assert(content.includes(`permission="${p.perm}"`), `${p.file} guarded with ${p.perm}`);
    assert(content.includes('SettingsSubnav'), `${p.file} includes SettingsSubnav`);
  }
}

// 4. Verify Architectural Invariants
console.log('\n--- 4. Architectural Boundaries & Prohibitions ---');
assert(!fs.existsSync(path.join(ROOT, 'src/app/api/settings')), 'No unauthorized Next.js API route created for settings');
assert(!fs.existsSync(path.join(ROOT, 'src/app/api/staff')), 'No unauthorized Next.js API route created for staff');
assert(!fs.existsSync(path.join(ROOT, 'src/pages/api')), 'No legacy pages/api directory exists');

console.log('\n================================================================');
console.log(`TEST SUMMARY: ${passCount} Passed, ${failCount} Failed`);
console.log('================================================================\n');

if (failCount > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
