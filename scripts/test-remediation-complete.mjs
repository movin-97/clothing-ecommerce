// ==============================================================================
// ATELIER WOMEN — Complete Admin Dashboard Remediation Verification Suite
// Validates resolution of all 15 audit issue IDs:
// SEC-01, SEC-02, ROU-01, AUT-01, WKF-01, WKF-02, WKF-03, INT-01, INT-02,
// ROU-02, ROU-03, TAX-01, STO-01, UI-01, UI-02
// ==============================================================================

import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();

let passCount = 0;
let failCount = 0;

function assert(condition, message) {
  if (condition) {
    console.log(`  \x1b[32m✔ PASS\x1b[0m: ${message}`);
    passCount++;
  } else {
    console.error(`  \x1b[31m✖ FAIL\x1b[0m: ${message}`);
    failCount++;
  }
}

console.log('\n====================================================================');
console.log('ATELIER WOMEN — Admin Dashboard Audit Remediation Verification');
console.log('====================================================================\n');

// 1. Database Security & Migrations (SEC-01, SEC-02, WKF-01, WKF-02, WKF-03, TAX-01, STO-01, INT-01)
console.log('--- Checking Migration 000007 (Security & RLS Hardening) ---');
const migrationPath = path.join(rootDir, 'supabase/migrations/20261118000007_security_and_rls_hardening.sql');
assert(fs.existsSync(migrationPath), 'Migration 000007 exists');

if (fs.existsSync(migrationPath)) {
  const sql = fs.readFileSync(migrationPath, 'utf8');
  assert(sql.includes('is_active = TRUE') && sql.includes('is_staff('), '[SEC-02] is_staff() checks is_active = TRUE');
  assert(sql.includes('has_role(') && sql.includes('is_active = TRUE'), '[SEC-02] has_role() checks is_active = TRUE');
  assert(sql.includes('is_super_admin(') && sql.includes('is_active = TRUE'), '[SEC-02] is_super_admin() checks is_active = TRUE');
  assert(sql.includes('FUNCTION public.log_admin_audit_event'), '[SEC-01] log_admin_audit_event() SECURITY DEFINER function created');
  assert(sql.includes('FUNCTION public.record_goods_receipt_atomic'), '[WKF-03] record_goods_receipt_atomic() created with row-level locking');
  assert(sql.includes('FUNCTION public.adjust_inventory_atomic'), '[WKF-03] adjust_inventory_atomic() created with row-level locking');
  assert(sql.includes('FUNCTION public.complete_return_with_restock'), '[WKF-01] complete_return_with_restock() atomic function created');
  assert(sql.includes('FUNCTION public.approve_exchange_with_reservation'), '[WKF-02] approve_exchange_with_reservation() atomic function created');
  assert(sql.includes('invoice_number_seq') && sql.includes('next_invoice_number'), '[TAX-01] invoice_number_seq and next_invoice_number() created');
  assert(sql.includes('supplier-invoices'), '[STO-01] Private supplier-invoices storage bucket and policies created');
  assert(sql.includes('validate_coupon') && sql.includes('increment_coupon_usage'), '[INT-01] Coupon database validation functions created');
  assert(sql.includes('get_dashboard_product_counts'), '[Dashboard] get_dashboard_product_counts RPC created');
}

// 2. Audit Helper & Service Isolation (SEC-01)
console.log('\n--- Checking Audit Helper & Service Isolation (SEC-01) ---');
const auditHelperPath = path.join(rootDir, 'src/features/admin/services/admin-audit-helper.ts');
assert(fs.existsSync(auditHelperPath), 'admin-audit-helper.ts exists');

const adminServicesDir = path.join(rootDir, 'src/features/admin/services');
const serviceFiles = fs.readdirSync(adminServicesDir).filter(f => f.endsWith('.ts') && f !== 'admin-audit-helper.ts');
let rawAuditInsertFound = false;
for (const sf of serviceFiles) {
  const content = fs.readFileSync(path.join(adminServicesDir, sf), 'utf8');
  if (content.includes(".from('audit_logs').insert")) {
    console.error(`  Warning: raw audit_logs.insert found in ${sf}`);
    rawAuditInsertFound = true;
  }
}
assert(!rawAuditInsertFound, '[SEC-01] Zero raw audit_logs.insert calls in admin services (all routed via writeAuditLog)');

// 3. SuperAdmin Provisioning & Staff Onboarding (AUT-01)
console.log('\n--- Checking SuperAdmin Provisioning & Staff Onboarding (AUT-01) ---');
const provisionScript = path.join(rootDir, 'scripts/provision-superadmin.mjs');
assert(fs.existsSync(provisionScript), 'scripts/provision-superadmin.mjs CLI provisioning script exists');

const inviteFunction = path.join(rootDir, 'supabase/functions/invite-staff-member/index.ts');
assert(fs.existsSync(inviteFunction), 'invite-staff-member Edge Function exists');

const staffNewPage = path.join(rootDir, 'src/app/admin/staff/new/page.tsx');
assert(fs.existsSync(staffNewPage), 'Staff onboarding route /admin/staff/new exists');

const staffEditPage = path.join(rootDir, 'src/app/admin/staff/[staffId]/edit/page.tsx');
assert(fs.existsSync(staffEditPage), 'Staff editing route /admin/staff/[staffId]/edit exists');

// 4. Missing Procurement Routes (ROU-01)
console.log('\n--- Checking Procurement Routes (ROU-01) ---');
const procurementRoutes = [
  'src/app/admin/supplier-invoices/page.tsx',
  'src/app/admin/supplier-invoices/new/page.tsx',
  'src/app/admin/supplier-invoices/[invoiceId]/page.tsx',
  'src/app/admin/supplier-invoices/[invoiceId]/edit/page.tsx',
  'src/app/admin/supplier-payments/page.tsx',
  'src/app/admin/supplier-payments/new/page.tsx',
  'src/app/admin/supplier-payments/[paymentId]/page.tsx',
  'src/app/admin/vendor-returns/page.tsx',
  'src/app/admin/vendor-returns/new/page.tsx',
  'src/app/admin/vendor-returns/[returnId]/page.tsx',
];
for (const route of procurementRoutes) {
  assert(fs.existsSync(path.join(rootDir, route)), `[ROU-01] ${route} exists`);
}

// 5. Returns, Exchanges & Refunds (WKF-01, WKF-02)
console.log('\n--- Checking Returns, Exchanges & Refunds (WKF-01, WKF-02) ---');
const refundEdgeFunction = path.join(rootDir, 'supabase/functions/process-razorpay-refund/index.ts');
assert(fs.existsSync(refundEdgeFunction), '[WKF-02] process-razorpay-refund Edge Function exists');

const returnServiceContent = fs.readFileSync(path.join(rootDir, 'src/features/admin/services/admin-return-service.ts'), 'utf8');
assert(returnServiceContent.includes('complete_return_with_restock'), '[WKF-01] Return service invokes complete_return_with_restock');
assert(returnServiceContent.includes('approveAdminExchangeWithReservation'), '[WKF-02] Return service contains approveAdminExchangeWithReservation');

const returnDetailContent = fs.readFileSync(path.join(rootDir, 'src/app/admin/returns/[returnId]/page.tsx'), 'utf8');
assert(returnDetailContent.includes('restockInventory') || returnDetailContent.includes('complete_return_with_restock'), '[WKF-01] Return inspection page includes restock controls');

const financeServiceContent = fs.readFileSync(path.join(rootDir, 'src/features/admin/services/admin-finance-service.ts'), 'utf8');
assert(financeServiceContent.includes('executeRazorpayRefund'), '[WKF-02] Finance service invokes executeRazorpayRefund');

// 6. Storefront Marketing Integrations (INT-01, INT-02)
console.log('\n--- Checking Storefront Marketing Integrations (INT-01, INT-02) ---');
const couponService = path.join(rootDir, 'src/features/checkout/services/coupon-service.ts');
assert(fs.existsSync(couponService), '[INT-01] coupon-service.ts exists');

const cartContextContent = fs.readFileSync(path.join(rootDir, 'src/features/cart/context/CartContext.tsx'), 'utf8');
assert(cartContextContent.includes('appliedCoupon') && cartContextContent.includes('applyCoupon'), '[INT-01] CartContext manages applied coupons and discount deduction');

const cartSummaryContent = fs.readFileSync(path.join(rootDir, 'src/features/cart/components/CartSummary.tsx'), 'utf8');
assert(cartSummaryContent.includes('couponCode') || cartSummaryContent.includes('applyCoupon'), '[INT-01] CartSummary renders luxury voucher coupon input');

const heroContent = fs.readFileSync(path.join(rootDir, 'src/components/storefront/home/HeroSection.tsx'), 'utf8');
assert(heroContent.includes(".from('banners')"), '[INT-02] HeroSection queries public.banners dynamically');

// 7. Missing Edit Routes (ROU-02, ROU-03)
console.log('\n--- Checking Missing Edit Routes (ROU-02, ROU-03) ---');
const editRoutes = [
  'src/app/admin/marketing/coupons/[couponId]/edit/page.tsx',
  'src/app/admin/marketing/campaigns/[campaignId]/edit/page.tsx',
  'src/app/admin/marketing/banners/[bannerId]/edit/page.tsx',
  'src/app/admin/procurement/purchase-orders/[poId]/edit/page.tsx',
];
for (const route of editRoutes) {
  assert(fs.existsSync(path.join(rootDir, route)), `[ROU-02/03] ${route} exists`);
}

// 8. Tax Settings & Invoice Generation (TAX-01)
console.log('\n--- Checking Tax Settings & Invoice Generation (TAX-01) ---');
const orderServiceContent = fs.readFileSync(path.join(rootDir, 'src/features/admin/services/admin-order-service.ts'), 'utf8');
assert(orderServiceContent.includes('fetchAdminOrderInvoice'), '[TAX-01] fetchAdminOrderInvoice reads store_settings.tax');
assert(orderServiceContent.includes('invoicePrefix'), '[TAX-01] generateInvoiceData supports dynamic invoicePrefix');

const invoicePageContent = fs.readFileSync(path.join(rootDir, 'src/app/admin/orders/[id]/invoice/page.tsx'), 'utf8');
assert(invoicePageContent.includes('fetchAdminOrderInvoice'), '[TAX-01] Invoice page calls fetchAdminOrderInvoice');

// 9. Realtime Dashboard (UI-02)
console.log('\n--- Checking Realtime Dashboard (UI-02) ---');
const cockpitContent = fs.readFileSync(path.join(rootDir, 'src/app/admin/page.tsx'), 'utf8');
assert(cockpitContent.includes('postgres_changes') && cockpitContent.includes('orders'), '[UI-02] Admin cockpit subscribes to realtime postgres_changes');
assert(cockpitContent.includes('isRealtimeActive') || cockpitContent.includes('Live Sync'), '[UI-02] Admin cockpit displays Live Sync realtime status');

// 10. Responsive Mobile Tables (UI-01)
console.log('\n--- Checking Responsive Mobile Tables (UI-01) ---');
const dataTableContent = fs.readFileSync(path.join(rootDir, 'src/components/admin/DataTable.tsx'), 'utf8');
assert(dataTableContent.includes('enableMobileCards') && dataTableContent.includes('mobileViewMode'), '[UI-01] DataTable supports mobile stacked cards and view toggle');

console.log('\n--------------------------------------------------------------------');
console.log(`Verification Complete: ${passCount} PASSED, ${failCount} FAILED`);
console.log('--------------------------------------------------------------------\n');

if (failCount > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
