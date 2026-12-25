import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const ROOT = path.resolve(process.cwd());
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8');

describe('Shipping Label Redesign, QR Token Autofill, Courier Editing & Auto GST Invoice', () => {
  it('renders standalone thermal shipping label with no logo/admin header and 39mm QR code', () => {
    const label = read('src/components/shipping/ShippingLabelDocument.tsx');
    assert.doesNotMatch(label, /data\.sender\.logoUrl/);
    assert.match(label, /w-\[39mm\] h-\[39mm\]/);
    assert.match(label, /SCAN TO TRACK/);
    assert.match(label, /RETURN \/ SENDER/);
    assert.match(label, /data\.isCod \? 'COD' : 'PREPAID'/);
    assert.match(label, /data\.isCod \?/);
  });

  it('defines secure opaque SHA-256 QR token migration without exposing raw phone or UUID in URL', () => {
    const sql = read('supabase/migrations/20261225000002_shipping_label_qr_tokens.sql');
    assert.match(sql, /token_hash\s+TEXT NOT NULL UNIQUE/);
    assert.match(sql, /digest\(v_raw_token, 'sha256'\)/);
    assert.match(sql, /v_status NOT IN \('PACKED', 'SHIPPED'\)/);
    assert.match(sql, /v_row\.revoked_at IS NOT NULL/);
    assert.match(sql, /v_row\.expires_at <= timezone/);
    assert.match(sql, /REVOKE ALL ON FUNCTION public\.issue_shipping_label_token\(UUID\) FROM PUBLIC, anon/);

    const labelPage = read('src/app/admin/orders/[id]/label/page.tsx');
    assert.match(labelPage, /rpc\('issue_shipping_label_token'/);
    assert.match(labelPage, /\?token=\$\{encodeURIComponent\(qrToken\)\}/);
    assert.doesNotMatch(labelPage, /\?phone=/);

    const trackPage = read('src/app/(store)/track-order/page.tsx');
    assert.match(trackPage, /rpc\('resolve_shipping_label_token'/);
    assert.match(trackPage, /setOrderReference\(res\.orderReference\)/);
    assert.match(trackPage, /setContact\(res\.phone\)/);
  });

  it('allows post-shipment courier editing strictly in SHIPPED / OUT_FOR_DELIVERY with audit logging', () => {
    const svc = read('src/features/admin/services/admin-order-service.ts');
    assert.match(svc, /export async function updateAdminCourierDetails/);
    assert.match(svc, /const allowedStatuses = \['SHIPPED', 'OUT_FOR_DELIVERY'\]/);
    assert.match(svc, /ORDER_COURIER_UPDATED/);
    assert.match(svc, /previousCourierName/);
    assert.match(svc, /newCourierName/);

    const orderPage = read('src/app/admin/orders/[id]/page.tsx');
    assert.match(orderPage, /COURIER \/ SHIPPING DETAILS/i);
    assert.match(orderPage, /handleSaveCourierEdit/);
  });

  it('automatically issues GST tax invoice idempotently on PACKED -> SHIPPED for both PREPAID & COD', () => {
    const svc = read('src/features/admin/services/admin-order-service.ts');
    const occurrences = svc.match(/issueOrderInvoiceAdmin\(orderId\)/g) ?? [];
    assert.equal(occurrences.length, 2, 'Expected auto-invoice in both updateAdminOrderStatus and recordManualDispatch');
    assert.match(svc, /fetchIssuedInvoiceByOrderId\(orderId\)/);
  });

  it('hides AdminTopbar and AdminSidebar cleanly in print mode without blank overflow', () => {
    const topbar = read('src/components/admin/AdminTopbar.tsx');
    assert.match(topbar, /data-admin-header/);
    assert.match(topbar, /print:hidden/);

    const layout = read('src/app/admin/layout.tsx');
    assert.match(layout, /data-admin-sidebar/);
    assert.match(layout, /print:overflow-visible/);

    const css = read('src/app/globals.css');
    assert.match(css, /\[data-admin-header\]/);
    assert.match(css, /\[data-admin-sidebar\]/);
    assert.match(css, /overflow:\s*visible\s*!important/);
  });

  it('enforces no-store dynamic storefront caching and BFCache refresh without clearing auth/cart', () => {
    const nextCfg = read('next.config.ts');
    assert.match(nextCfg, /dynamicStorefrontNoStoreHeaders/);
    assert.match(nextCfg, /no-store, must-revalidate, max-age=0/);

    const supaServer = read('src/lib/supabase/server.ts');
    assert.match(supaServer, /cache:\s*'no-store'/);

    const cmsServer = read('src/features/cms/services/cms-server-service.ts');
    assert.doesNotMatch(cmsServer, /unstable_cache/);

    const providers = read('src/components/storefront/layout/StorefrontProviders.tsx');
    assert.match(providers, /pageshow/);
    assert.match(providers, /event\.persisted/);
    assert.doesNotMatch(providers, /localStorage\.clear\(/);
    assert.doesNotMatch(providers, /sessionStorage\.clear\(/);
  });

  it('uses local WebP default hero banner as full-width background with Admin override & error fallback', () => {
    const heroPath = path.join(ROOT, 'public/images/default-hero-banner.webp');
    assert.ok(fs.existsSync(heroPath), 'Expected public/images/default-hero-banner.webp to exist');
    assert.ok(fs.statSync(heroPath).size > 10_000, 'Expected non-trivial WebP asset');

    const hero = read('src/components/storefront/home/HeroSection.tsx');
    assert.match(hero, /\/images\/default-hero-banner\.webp/);
    assert.match(hero, /object-cover/);
    assert.match(hero, /onError=/);
    assert.doesNotMatch(hero, /lg:col-span-7/);
  });
});
