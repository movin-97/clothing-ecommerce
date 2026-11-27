import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Provide environment variables for Node process
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.join(__dirname, '..');
const envLocalPath = path.join(rootDir, '.env.local');

if (fs.existsSync(envLocalPath)) {
  const envContent = fs.readFileSync(envLocalPath, 'utf8');
  for (const line of envContent.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx !== -1) {
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^["']|["']$/g, '');
      process.env[key] = val;
    }
  }
}

async function runServiceTests() {
  console.log('================================================================');
  console.log('ATELIER WOMEN — ADMIN SERVICES COMPREHENSIVE INTEGRATION SUITE');
  console.log('Testing live service methods against Supabase');
  console.log('================================================================\n');

  // Import services dynamically after setting env vars
  const { fetchAdminPayments, fetchAdminRefunds } = await import('../src/features/admin/services/admin-finance-service.ts');
  const { fetchAdminReturns } = await import('../src/features/admin/services/admin-return-service.ts');
  const { fetchStaffAccounts, fetchAuditLogs, fetchStoreSettings } = await import('../src/features/admin/services/admin-settings-service.ts');
  const { fetchAdminCoupons, fetchAdminCampaigns, fetchAdminBanners } = await import('../src/features/admin/services/admin-marketing-service.ts');
  const {
    fetchAdminVendors,
    fetchAdminPurchaseOrders,
    fetchAdminGoodsReceipts,
    fetchAdminSupplierInvoices,
    fetchAdminSupplierPayments,
    fetchAdminVendorReturns,
  } = await import('../src/features/admin/services/admin-procurement-service.ts');
  const { fetchStockMovements } = await import('../src/features/admin/services/admin-inventory-service.ts');
  const { fetchAdminProducts, fetchAdminCategories, fetchAdminCollections } = await import('../src/features/admin/services/admin-catalog-service.ts');
  const { fetchAdminOrders } = await import('../src/features/admin/services/admin-order-service.ts');
  const { fetchAdminCustomers } = await import('../src/features/admin/services/admin-customer-service.ts');
  const { fetchDashboardOverviewData } = await import('../src/features/admin/services/admin-dashboard-service.ts');

  let passed = 0;
  let failed = 0;

  async function testService(name, fn) {
    try {
      const result = await fn();
      console.log(`✅ [PASS] ${name} -> OK (data returned: ${typeof result})`);
      passed++;
    } catch (err) {
      console.error(`❌ [FAIL] ${name} -> Error: ${err.message}`);
      failed++;
    }
  }

  // 1. Finance Services
  await testService('Finance: fetchAdminPayments', () => fetchAdminPayments({}));
  await testService('Finance: fetchAdminRefunds', () => fetchAdminRefunds({}));

  // 2. Return Services
  await testService('Returns: fetchAdminReturns', () => fetchAdminReturns({}));

  // 3. Settings & Staff Services
  await testService('Settings: fetchStaffAccounts', () => fetchStaffAccounts());
  await testService('Settings: fetchStoreSettings(general)', () => fetchStoreSettings('general'));
  await testService('Settings: fetchAuditLogs', () => fetchAuditLogs({}));

  // 4. Marketing Services
  await testService('Marketing: fetchAdminCoupons', () => fetchAdminCoupons({}));
  await testService('Marketing: fetchAdminCampaigns', () => fetchAdminCampaigns({}));
  await testService('Marketing: fetchAdminBanners', () => fetchAdminBanners({}));

  // 5. Procurement Services
  await testService('Procurement: fetchAdminVendors', () => fetchAdminVendors({}));
  await testService('Procurement: fetchAdminPurchaseOrders', () => fetchAdminPurchaseOrders({}));
  await testService('Procurement: fetchAdminGoodsReceipts', () => fetchAdminGoodsReceipts({}));
  await testService('Procurement: fetchAdminSupplierInvoices', () => fetchAdminSupplierInvoices({}));
  await testService('Procurement: fetchAdminSupplierPayments', () => fetchAdminSupplierPayments({}));
  await testService('Procurement: fetchAdminVendorReturns', () => fetchAdminVendorReturns({}));

  // 6. Inventory Services
  await testService('Inventory: fetchStockMovements', () => fetchStockMovements({}));

  // 7. Catalog Services
  await testService('Catalog: fetchAdminProducts', () => fetchAdminProducts({}));
  await testService('Catalog: fetchAdminCategories', () => fetchAdminCategories());
  await testService('Catalog: fetchAdminCollections', () => fetchAdminCollections());

  // 8. Order Services
  await testService('Orders: fetchAdminOrders', () => fetchAdminOrders({}));

  // 9. Customer Services
  await testService('Customers: fetchAdminCustomers', () => fetchAdminCustomers({}));

  // 10. Dashboard Services
  await testService('Dashboard: fetchDashboardOverviewData', () => fetchDashboardOverviewData(30));

  console.log('\n================================================================');
  console.log(`RESULTS: ${passed} PASSED | ${failed} FAILED (TOTAL: ${passed + failed})`);
  console.log('================================================================');

  if (failed > 0) {
    process.exit(1);
  }
}

runServiceTests().catch((e) => {
  console.error('Fatal test error:', e);
  process.exit(1);
});
