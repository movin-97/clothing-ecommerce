import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  applyGlobalPriceAdjustment,
  normalizeGlobalPriceAdjustment,
} from './global-price-adjustment.ts';

const ROOT = process.cwd();

test('Global price adjustment math: 0%, +5%, -5%, decimals, coupon offer, and no compounding', () => {
  // Initial 0%
  assert.equal(applyGlobalPriceAdjustment(100, 0), 100);
  // Increase +5%
  assert.equal(applyGlobalPriceAdjustment(100, 5), 105);
  assert.equal(applyGlobalPriceAdjustment(200, 5), 210);
  assert.equal(applyGlobalPriceAdjustment(500, 5), 525);
  assert.equal(applyGlobalPriceAdjustment(1000, 5), 1050);
  // Decrease -5%
  assert.equal(applyGlobalPriceAdjustment(100, -5), 95);
  assert.equal(applyGlobalPriceAdjustment(200, -5), 190);
  assert.equal(applyGlobalPriceAdjustment(500, -5), 475);
  assert.equal(applyGlobalPriceAdjustment(1000, -5), 950);
  // Changing +5% -> -5% uses original base price (NO compounding)
  const afterPlus5 = applyGlobalPriceAdjustment(100, 5);
  assert.equal(afterPlus5, 105);
  const afterMinus5 = applyGlobalPriceAdjustment(100, -5);
  assert.equal(afterMinus5, 95);
  // Offer scenario: ₹100 + 5% = ₹105; additional 10% coupon = ₹94.50
  const adjustedWithCoupon = Math.round(afterPlus5 * 100 * 0.9) / 100;
  assert.equal(adjustedWithCoupon, 94.5);
  // Reset to 0% restores exact base price
  assert.equal(applyGlobalPriceAdjustment(100, 0), 100);
  // Decimal percentage
  assert.equal(applyGlobalPriceAdjustment(1000, 2.5), 1025);
  // Invalid / extreme values safely fall back to 0
  assert.equal(normalizeGlobalPriceAdjustment(-51), 0);
  assert.equal(normalizeGlobalPriceAdjustment(250), 0);
  assert.equal(normalizeGlobalPriceAdjustment(Number.NaN), 0);
  assert.equal(normalizeGlobalPriceAdjustment(Number.POSITIVE_INFINITY), 0);
});

test('create-razorpay-order applies authoritative non-compounding global adjustment once per checkout', () => {
  const fnPath = path.join(ROOT, 'supabase/functions/create-razorpay-order/index.ts');
  const src = fs.readFileSync(fnPath, 'utf8');

  assert.match(src, /applyGlobalPriceAdjustment/, 'Must apply global price adjustment server-side');
  assert.match(src, /globalPriceAdjustmentPercent/, 'Must read globalPriceAdjustmentPercent from store_settings');
  assert.match(src, /\.eq\('key',\s*'general'\)/, 'Must read public general settings key');
  assert.match(src, /rupeesToPaise\(authoritativePrice\)/, 'Must compute lineTotalPaise from adjusted price');
});

test('product-service applies global price adjustment without overwriting DB base prices', () => {
  const src = fs.readFileSync(
    path.join(ROOT, 'src/features/products/services/product-service.ts'),
    'utf8'
  );
  assert.match(src, /applyGlobalPriceAdjustmentToPair/, 'Must adjust both base and original prices');
  assert.match(src, /getActiveGlobalPriceAdjustmentPercent/, 'Must cache global adjustment lookup');
  assert.match(src, /invalidateGlobalPriceAdjustmentCache/, 'Must expose cache invalidation hook');
});

test('Admin General Settings validates global adjustment and renders preview + confirmation dialog', () => {
  const settingsSvc = fs.readFileSync(
    path.join(ROOT, 'src/features/admin/services/admin-settings-service.ts'),
    'utf8'
  );
  assert.match(settingsSvc, /validateGlobalPriceAdjustment/, 'Must validate adjustment before upsert');

  const ui = fs.readFileSync(
    path.join(ROOT, 'src/features/admin/components/GlobalPriceAdjustmentSection.tsx'),
    'utf8'
  );
  assert.match(ui, /Global Price Adjustment/);
  assert.match(ui, /Increase Price/);
  assert.match(ui, /Decrease Price/);
  assert.match(ui, /Adjustment Percentage \(%\)/);
  assert.match(ui, /ConfirmationDialog/);
  assert.match(ui, /Reset to 0%/);
});

test('Custom Delivery Partner (Others) enforces required name and never persists literal Others', () => {
  const shipSrc = fs.readFileSync(
    path.join(ROOT, 'src/app/admin/orders/[id]/ship/page.tsx'),
    'utf8'
  );
  assert.match(shipSrc, /OTHERS_COURIER_OPTION\s*=\s*'Others'/);
  assert.match(shipSrc, /Enter Delivery Partner Name/);
  assert.match(shipSrc, /e\.g\. Local Courier, Professional Courier, Regional Delivery Service/);
  assert.match(shipSrc, /PREDEFINED_COURIER_NAMES\.has\(data\.courierName\)/, 'Must auto-select Others on edit');

  const orderSvc = fs.readFileSync(
    path.join(ROOT, 'src/features/admin/services/admin-order-service.ts'),
    'utf8'
  );
  assert.match(
    orderSvc,
    /cleanCourierName\.toLowerCase\(\)\s*===\s*'others'/,
    'Service layer must reject literal "Others" courier name'
  );
});

test('SSR homepage, SSR PDP, cart reconciliation, and admin catalog all apply global price adjustment', () => {
  const homepageSrc = fs.readFileSync(
    path.join(ROOT, 'src/features/products/services/homepage-server.ts'),
    'utf8'
  );
  assert.match(homepageSrc, /getPublicBusinessSettings/, 'Homepage SSR must load global price setting');
  assert.match(
    homepageSrc,
    /mapDbRowToCatalogProduct\(row as Record<string, unknown>,\s*globalAdjPct\)/,
    'Homepage SSR must pass globalAdjPct to mapDbRowToCatalogProduct'
  );

  const pdpServerSrc = fs.readFileSync(
    path.join(ROOT, 'src/features/products/services/product-server-service.ts'),
    'utf8'
  );
  assert.match(pdpServerSrc, /getPublicBusinessSettings/, 'PDP SSR must load global price setting');
  assert.match(
    pdpServerSrc,
    /mapDbRowToCatalogProduct\(row as Record<string, unknown>,\s*globalAdjPct\)/,
    'PDP SSR must pass globalAdjPct to mapDbRowToCatalogProduct'
  );

  const prodSvcSrc = fs.readFileSync(
    path.join(ROOT, 'src/features/products/services/product-service.ts'),
    'utf8'
  );
  assert.match(
    prodSvcSrc,
    /store_settings\?select=value&key=eq\.general/,
    'product-service must support server-side fetch of global adjustment'
  );

  const cartSvcSrc = fs.readFileSync(
    path.join(ROOT, 'src/features/cart/services/cart-service.ts'),
    'utf8'
  );
  assert.match(
    cartSvcSrc,
    /applyGlobalPriceAdjustmentToPair/,
    'Cart reconciliation must apply global price adjustment'
  );

  const adminProductsSrc = fs.readFileSync(
    path.join(ROOT, 'src/app/admin/products/page.tsx'),
    'utf8'
  );
  assert.match(
    adminProductsSrc,
    /applyGlobalPriceAdjustment/,
    'Admin catalog listing must display effective adjusted price'
  );
  assert.match(
    adminProductsSrc,
    /Base: ₹/,
    'Admin catalog listing must also display original base price'
  );
});
