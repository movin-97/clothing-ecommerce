// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (ATELIER Women)
// Stage 9 Verification Suite: Reports & Analytics Module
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
console.log('ATELIER WOMEN — STAGE 9: REPORTS & ANALYTICS VERIFICATION SUITE');
console.log('================================================================\n');

// 1. Verify Core Service & Widget Files
console.log('--- 1. Service & Widget Module Existence ---');
const servicePath = path.join(ROOT, 'src/features/admin/services/admin-reports-service.ts');
assert(fs.existsSync(servicePath), 'admin-reports-service.ts exists');

const widgetPath = path.join(ROOT, 'src/features/admin/components/ReportWidgets.tsx');
assert(fs.existsSync(widgetPath), 'ReportWidgets.tsx exists');

const indexPath = path.join(ROOT, 'src/features/admin/index.ts');
assert(fs.existsSync(indexPath), 'admin/index.ts exists');

const indexContent = fs.readFileSync(indexPath, 'utf-8');
assert(indexContent.includes("export * from './services/admin-reports-service'"), 'admin-reports-service is exported in admin/index.ts');
assert(indexContent.includes("export * from './components/ReportWidgets'"), 'ReportWidgets is exported in admin/index.ts');

// 2. Verify Service Functions & Logic
console.log('\n--- 2. Authoritative Reports Service Functions ---');
const serviceContent = fs.readFileSync(servicePath, 'utf-8');
assert(serviceContent.includes('export async function fetchReportsOverview'), 'fetchReportsOverview() defined');
assert(serviceContent.includes('export async function fetchSalesReport'), 'fetchSalesReport() defined');
assert(serviceContent.includes('export async function fetchOrdersReport'), 'fetchOrdersReport() defined');
assert(serviceContent.includes('export async function fetchProductsReport'), 'fetchProductsReport() defined');
assert(serviceContent.includes('export async function fetchInventoryReport'), 'fetchInventoryReport() defined');
assert(serviceContent.includes('export async function fetchCustomersReport'), 'fetchCustomersReport() defined');
assert(serviceContent.includes('export async function fetchFinanceReport'), 'fetchFinanceReport() defined');
assert(serviceContent.includes('export async function fetchProcurementReport'), 'fetchProcurementReport() defined');
assert(serviceContent.includes('export function exportReportCSV'), 'exportReportCSV() defined with UTF-8 BOM');
assert(serviceContent.includes('\\uFEFF'), 'exportReportCSV prepends UTF-8 BOM for Excel compatibility');

// 3. Verify Dedicated Report Pages
console.log('\n--- 3. Dedicated Reporting Routes (Zero Modals) ---');
const requiredPages = [
  { file: 'src/app/admin/reports/page.tsx', route: '/admin/reports', perm: 'REPORT_VIEW' },
  { file: 'src/app/admin/reports/sales/page.tsx', route: '/admin/reports/sales', perm: 'REPORT_VIEW' },
  { file: 'src/app/admin/reports/orders/page.tsx', route: '/admin/reports/orders', perm: 'REPORT_VIEW' },
  { file: 'src/app/admin/reports/products/page.tsx', route: '/admin/reports/products', perm: 'REPORT_VIEW' },
  { file: 'src/app/admin/reports/inventory/page.tsx', route: '/admin/reports/inventory', perm: 'REPORT_VIEW' },
  { file: 'src/app/admin/reports/customers/page.tsx', route: '/admin/reports/customers', perm: 'REPORT_VIEW' },
  { file: 'src/app/admin/reports/finance/page.tsx', route: '/admin/reports/finance', perm: 'FINANCE_REPORT_VIEW' },
  { file: 'src/app/admin/reports/procurement/page.tsx', route: '/admin/reports/procurement', perm: 'REPORT_VIEW' },
  { file: 'src/app/admin/procurement/reports/page.tsx', route: '/admin/procurement/reports', perm: null },
  { file: 'src/app/admin/analytics/page.tsx', route: '/admin/analytics', perm: 'REPORT_VIEW' },
];

for (const p of requiredPages) {
  const fullPath = path.join(ROOT, p.file);
  const exists = fs.existsSync(fullPath);
  assert(exists, `Page file exists: ${p.file}`);

  if (exists) {
    const content = fs.readFileSync(fullPath, 'utf-8');
    if (p.perm) {
      assert(content.includes(`permission="${p.perm}"`), `${p.file} guarded with ${p.perm}`);
    }
    // Verify Indian currency formatting
    if (p.file !== 'src/app/admin/procurement/reports/page.tsx') {
      assert(content.includes('en-IN') || content.includes('₹'), `${p.file} uses Indian Rupee currency formatting`);
    }
  }
}

// 4. Verify Architectural Invariants
console.log('\n--- 4. Architectural Boundaries & Prohibitions ---');
// Verify no forbidden Next.js API route handlers were created
assert(!fs.existsSync(path.join(ROOT, 'src/app/api/reports')), 'No unauthorized Next.js API route created');
assert(!fs.existsSync(path.join(ROOT, 'src/pages/api')), 'No legacy pages/api directory exists');

console.log('\n================================================================');
console.log(`TEST SUMMARY: ${passCount} Passed, ${failCount} Failed`);
console.log('================================================================\n');

if (failCount > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
