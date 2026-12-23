import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const repoRoot = path.resolve(import.meta.dirname, '../../..');
const read = (rel) => fs.readFileSync(path.join(repoRoot, rel), 'utf8');

test('Maintenance page is dynamic RSC loading public branding from getPublicBusinessSettings', () => {
  const pageSrc = read('src/app/maintenance/page.tsx');
  assert.match(pageSrc, /export const dynamic = 'force-dynamic'/);
  assert.match(pageSrc, /getPublicBusinessSettings\(\)/);
  assert.match(pageSrc, /robots:\s*\{\s*index:\s*false,\s*follow:\s*false\s*\}/);
  assert.match(pageSrc, /storeName=\{settings\.storeName\}/);
  assert.match(pageSrc, /logoUrl=\{settings\.logoUrl\}/);
  assert.match(pageSrc, /supportEmail=\{settings\.supportEmail\}/);
});

test('MaintenanceClientView renders logo fallback, mailto support link, copy, and valid PostgREST Try Again', () => {
  const viewSrc = read('src/app/maintenance/MaintenanceClientView.tsx');
  assert.match(viewSrc, /Under Maintenance/);
  assert.match(viewSrc, /We&apos;ll Be Back Soon!/);
  assert.match(viewSrc, /Thank you for your patience\./);
  assert.match(viewSrc, /Need assistance\?/);
  assert.match(viewSrc, /href=\{`mailto:\$\{cleanEmail\}`\}/);
  assert.match(viewSrc, /onError=\{\(\) => setFailedLogoUrl\(cleanLogo\)\}/);
  assert.match(viewSrc, /cache:\s*'no-store'/);
  assert.match(viewSrc, /inFlightRef\.current/);
  // Must NEVER append unknown cache-buster query params (PostgREST rejects &_=<ts> with 400 PGRST100)
  assert.doesNotMatch(viewSrc, /&_=/);
  // Minimal public projection returning only maintenanceMode boolean
  assert.match(viewSrc, /select=maintenanceMode:value->maintenanceMode&key=eq\.general/);
  // Fail-closed: strictly validates boolean type and only navigates home when === false
  assert.match(viewSrc, /typeof rows\[0\]\?\.maintenanceMode !== 'boolean'/);
  assert.match(viewSrc, /if \(isMaintenanceOn === false\)/);
  assert.match(viewSrc, /window\.location\.assign\('\/'\)/);
  assert.match(viewSrc, /Our store is still under maintenance\. Please check again shortly\./);
  assert.match(viewSrc, /motion-safe:animate-spin/);
  assert.match(viewSrc, /min-h-\[44px\]/);
  // Try Again must be read-only (never PATCH/POST/PUT/DELETE)
  assert.match(viewSrc, /method:\s*'GET'/);
  assert.doesNotMatch(viewSrc, /method:\s*'(POST|PUT|PATCH|DELETE)'/i);
});
