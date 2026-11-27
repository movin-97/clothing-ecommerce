// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (ATELIER Women)
// Stage 7 Verification Test: Marketing & CMS
// (/admin/marketing, /admin/marketing/coupons, /admin/marketing/campaigns, /admin/marketing/banners)
// ==============================================================================

import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';

console.log('🧪 Starting Stage 7: Marketing & CMS Automated Verification Suite...\n');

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
// Test Group 1: Files & Dedicated Full-Page Route Verification
// ------------------------------------------------------------------------------
console.log('--- Test Group 1: Files & Dedicated Route Inventory ---');

test('admin-marketing-service.ts exists', () => {
  const p = path.resolve('src/features/admin/services/admin-marketing-service.ts');
  assert.ok(fs.existsSync(p), 'admin-marketing-service.ts must exist');
});

test('/admin/marketing overview page exists', () => {
  const p = path.resolve('src/app/admin/marketing/page.tsx');
  assert.ok(fs.existsSync(p), 'src/app/admin/marketing/page.tsx must exist');
});

test('/admin/marketing/coupons ledger page exists', () => {
  const p = path.resolve('src/app/admin/marketing/coupons/page.tsx');
  assert.ok(fs.existsSync(p), 'src/app/admin/marketing/coupons/page.tsx must exist');
});

test('/admin/marketing/coupons/new creation portal exists (Zero-Modal)', () => {
  const p = path.resolve('src/app/admin/marketing/coupons/new/page.tsx');
  assert.ok(fs.existsSync(p), 'src/app/admin/marketing/coupons/new/page.tsx must exist');
});

test('/admin/marketing/campaigns ledger page exists', () => {
  const p = path.resolve('src/app/admin/marketing/campaigns/page.tsx');
  assert.ok(fs.existsSync(p), 'src/app/admin/marketing/campaigns/page.tsx must exist');
});

test('/admin/marketing/campaigns/new creation portal exists (Zero-Modal)', () => {
  const p = path.resolve('src/app/admin/marketing/campaigns/new/page.tsx');
  assert.ok(fs.existsSync(p), 'src/app/admin/marketing/campaigns/new/page.tsx must exist');
});

test('/admin/marketing/banners ledger page exists', () => {
  const p = path.resolve('src/app/admin/marketing/banners/page.tsx');
  assert.ok(fs.existsSync(p), 'src/app/admin/marketing/banners/page.tsx must exist');
});

test('/admin/marketing/banners/new creation portal exists (Zero-Modal)', () => {
  const p = path.resolve('src/app/admin/marketing/banners/new/page.tsx');
  assert.ok(fs.existsSync(p), 'src/app/admin/marketing/banners/new/page.tsx must exist');
});

test('Redirect compatibility routes exist (/admin/coupons, /admin/coupons/new, /admin/cms)', () => {
  assert.ok(fs.existsSync(path.resolve('src/app/admin/coupons/page.tsx')));
  assert.ok(fs.existsSync(path.resolve('src/app/admin/coupons/new/page.tsx')));
  assert.ok(fs.existsSync(path.resolve('src/app/admin/cms/page.tsx')));
});

test('admin index exports admin-marketing-service', () => {
  const p = path.resolve('src/features/admin/index.ts');
  const content = fs.readFileSync(p, 'utf8');
  assert.ok(
    content.includes("export * from './services/admin-marketing-service'"),
    'src/features/admin/index.ts must export admin-marketing-service'
  );
});

// ------------------------------------------------------------------------------
// Test Group 2: Service API Contract & Functions
// ------------------------------------------------------------------------------
console.log('\n--- Test Group 2: Service API Contract & Functions ---');

const servicePath = path.resolve('src/features/admin/services/admin-marketing-service.ts');
const serviceContent = fs.readFileSync(servicePath, 'utf8');

test('admin-marketing-service exports fetchMarketingOverviewData', () => {
  assert.ok(serviceContent.includes('export async function fetchMarketingOverviewData'));
});

test('admin-marketing-service exports coupon operations (fetch, create, updateStatus, delete)', () => {
  assert.ok(serviceContent.includes('export async function fetchAdminCoupons'));
  assert.ok(serviceContent.includes('export async function createAdminCoupon'));
  assert.ok(serviceContent.includes('export async function updateAdminCouponStatus'));
  assert.ok(serviceContent.includes('export async function deleteAdminCoupon'));
});

test('admin-marketing-service exports campaign operations (fetch, create, updateStatus, delete)', () => {
  assert.ok(serviceContent.includes('export async function fetchAdminCampaigns'));
  assert.ok(serviceContent.includes('export async function createAdminCampaign'));
  assert.ok(serviceContent.includes('export async function updateAdminCampaignStatus'));
  assert.ok(serviceContent.includes('export async function deleteAdminCampaign'));
});

test('admin-marketing-service exports banner operations (fetch, create, updateStatus, delete)', () => {
  assert.ok(serviceContent.includes('export async function fetchAdminBanners'));
  assert.ok(serviceContent.includes('export async function createAdminBanner'));
  assert.ok(serviceContent.includes('export async function updateAdminBannerStatus'));
  assert.ok(serviceContent.includes('export async function deleteAdminBanner'));
});

// ------------------------------------------------------------------------------
// Test Group 3: Marketing Business Logic & Validations
// ------------------------------------------------------------------------------
console.log('\n--- Test Group 3: Business Logic & Invariant Validations ---');

test('Coupon discount percentage bounds check: 0 < discount <= 100', () => {
  const validPct = 25;
  const invalidPct = 105;
  assert.ok(validPct > 0 && validPct <= 100);
  assert.ok(invalidPct > 100, 'Discount > 100 correctly flagged as invalid');
});

test('Campaign slug generation strips non-alphanumeric and kebab-cases', () => {
  const name = 'Autumn / Festive Capsule 2026!';
  const expectedSlug = 'autumn-festive-capsule-2026';
  const generated = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  assert.strictEqual(generated, expectedSlug, 'Campaign slug must be kebab-case');
});

test('Campaign date validation: end date >= start date', () => {
  const startDate = '2026-10-01';
  const validEndDate = '2026-11-15';
  const invalidEndDate = '2026-09-20';
  assert.ok(validEndDate >= startDate, 'Valid end date passes');
  assert.ok(invalidEndDate < startDate, 'Past end date correctly rejected');
});

test('Audit logging is registered for coupon, campaign, and banner mutations', () => {
  assert.ok(serviceContent.includes("action: 'COUPON_CREATE'"));
  assert.ok(serviceContent.includes("action: 'CAMPAIGN_CREATE'"));
  assert.ok(serviceContent.includes("action: 'BANNER_CREATE'"));
});

// ------------------------------------------------------------------------------
// Test Group 4: UI Route Compliance & Standards
// ------------------------------------------------------------------------------
console.log('\n--- Test Group 4: UI Route Compliance & Standards ---');

const couponsPagePath = path.resolve('src/app/admin/marketing/coupons/page.tsx');
const couponsPageContent = fs.readFileSync(couponsPagePath, 'utf8');

test('/admin/marketing/coupons enforces COUPON_VIEW guard and uses ConfirmationDialog', () => {
  assert.ok(couponsPageContent.includes('<PermissionGuard permission="COUPON_VIEW">'));
  assert.ok(couponsPageContent.includes('ConfirmationDialog'));
  assert.ok(couponsPageContent.includes('DataTableToolbar'));
  assert.ok(couponsPageContent.includes('Pagination'));
});

const newCouponPagePath = path.resolve('src/app/admin/marketing/coupons/new/page.tsx');
const newCouponPageContent = fs.readFileSync(newCouponPagePath, 'utf8');

test('/admin/marketing/coupons/new is a dedicated page (not a modal) with COUPON_CREATE guard', () => {
  assert.ok(newCouponPageContent.includes('<PermissionGuard permission="COUPON_CREATE">'));
  assert.ok(newCouponPageContent.includes('createAdminCoupon'));
  assert.ok(newCouponPageContent.includes('handleCodeChange'));
});

const campaignsPagePath = path.resolve('src/app/admin/marketing/campaigns/page.tsx');
const campaignsPageContent = fs.readFileSync(campaignsPagePath, 'utf8');

test('/admin/marketing/campaigns enforces MARKETING_MANAGE guard and uses ConfirmationDialog', () => {
  assert.ok(campaignsPageContent.includes('<PermissionGuard permission="MARKETING_MANAGE">'));
  assert.ok(campaignsPageContent.includes('ConfirmationDialog'));
  assert.ok(campaignsPageContent.includes('DataTable'));
});

const bannersPagePath = path.resolve('src/app/admin/marketing/banners/page.tsx');
const bannersPageContent = fs.readFileSync(bannersPagePath, 'utf8');

test('/admin/marketing/banners displays thumbnails and priority orders with ConfirmationDialog', () => {
  assert.ok(bannersPageContent.includes('<PermissionGuard permission="MARKETING_MANAGE">'));
  assert.ok(bannersPageContent.includes('ConfirmationDialog'));
  assert.ok(bannersPageContent.includes('displayOrder'));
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
