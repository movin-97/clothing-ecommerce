import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const repoRoot = path.resolve(import.meta.dirname, '../../..');
const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), 'utf8');

test('Official Brand Kit favicons and web assets are installed', () => {
  for (const rel of [
    'src/app/favicon.ico',
    'src/app/icon.svg',
    'src/app/icon.png',
    'src/app/apple-icon.png',
    'public/brand/icon-192.png',
    'public/brand/icon-512.png',
    'public/brand/emblem-burgundy.svg',
    'public/brand/emblem-gold.svg',
    'public/brand/header-horizontal-light-transparent.svg',
    'public/brand/header-horizontal-dark-transparent.svg',
    'public/brand/primary-stacked-light-bg.svg',
    'public/brand/primary-stacked-dark-bg.svg',
  ]) {
    const full = path.join(repoRoot, rel);
    assert.ok(fs.existsSync(full), `Missing Brand Kit asset: ${rel}`);
    assert.ok(fs.statSync(full).size > 0, `Empty Brand Kit asset: ${rel}`);
  }

  const iconSvg = read('src/app/icon.svg');
  assert.match(iconSvg, /#3E071E/);
  assert.match(iconSvg, /#D8B46F/);
});

test('Empty Brand Name semantics are preserved across server, context, metadata, and UI', () => {
  const serverSrc = read('src/features/store-settings/server.ts');
  assert.match(serverSrc, /function asPreservedString/);
  assert.match(serverSrc, /asPreservedString\(\s*general\.storeName/);
  assert.match(serverSrc, /asPreservedString\(\s*general\.tagline/);

  const ctxSrc = read('src/features/store-settings/BusinessSettingsContext.tsx');
  assert.match(ctxSrc, /typeof initialSettings\?\.storeName === 'string'/);
  assert.doesNotMatch(ctxSrc, /initialSettings\?\.storeName\?\.trim\(\) \|\|/);

  const layoutSrc = read('src/app/layout.tsx');
  assert.match(layoutSrc, /const brand = settings\.storeName\.trim\(\)/);
  assert.doesNotMatch(layoutSrc, /settings\.storeName \|\| 'Elavin Fashion Hub'/);

  const generalSettingsSrc = read('src/app/admin/settings/general/page.tsx');
  assert.match(generalSettingsSrc, /Remove brand logo/);
  assert.match(generalSettingsSrc, /upload-brand-logo/);
  assert.match(generalSettingsSrc, /image\/svg\+xml/);
});

test('No fake monogram fallback appears when logo is removed in Sidebar, Maintenance, or Loader', () => {
  const sidebarSrc = read('src/components/admin/AdminSidebar.tsx');
  assert.doesNotMatch(sidebarSrc, /const monogram =/);
  assert.match(sidebarSrc, /cleanLogoUrl \?/);

  const maintenanceSrc = read('src/app/maintenance/MaintenanceClientView.tsx');
  assert.doesNotMatch(maintenanceSrc, /const monogram =/);
  assert.doesNotMatch(maintenanceSrc, /\|\| 'Elavin Fashion Hub'/);

  const loaderSrc = read('src/components/shared/feedback/BrandedLoader.tsx');
  assert.match(loaderSrc, /--efh-burgundy/);
  assert.match(loaderSrc, /--efh-champagne/);
  assert.match(loaderSrc, /role="status"/);
  assert.match(loaderSrc, /showLogo &&/);
  assert.match(loaderSrc, /onError=\{\(\) => setFailedLogoUrl\(cleanLogo\)\}/);
  assert.ok(fs.existsSync(path.join(repoRoot, 'src/app/loading.tsx')));
});
