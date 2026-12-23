import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

test('src/proxy.ts enforces server-side Maintenance Mode with instant no-store check and staff bypass', () => {
  const proxySrc = fs.readFileSync(path.join(ROOT, 'src/proxy.ts'), 'utf8');

  assert.match(proxySrc, /cache:\s*'no-store'/, 'Maintenance check must bypass stale cache');
  assert.match(proxySrc, /maintenanceMode\s*===\s*true/, 'Must read canonical maintenanceMode boolean');
  assert.match(proxySrc, /\/admin.*\/auth.*\/maintenance/, 'Must exempt /admin, /auth, and /maintenance');
  assert.match(proxySrc, /staff_roles/, 'Only verified active staff may bypass maintenance mode');
  assert.match(proxySrc, /new URL\('\/maintenance',\s*request\.url\)/, 'Must redirect public visitors to /maintenance');
  assert.match(proxySrc, /Cache-Control.*no-store/, 'Maintenance redirect must not be cached');
});

test('Maintenance page renders clean branded message with noindex and no blocked storefront links', () => {
  const pageSrc = fs.readFileSync(path.join(ROOT, 'src/app/maintenance/page.tsx'), 'utf8');

  // Dynamic storeName (no hardcoded fallback when cleared in General Settings)
  assert.match(pageSrc, /settings\.storeName/);
  assert.match(pageSrc, /Under Maintenance/);
  assert.match(pageSrc, /index:\s*false,\s*follow:\s*false/);
  assert.doesNotMatch(pageSrc, /href=["']\/(products|collections|categories|checkout)/, 'Must not link to blocked storefront routes');
});

test('create-razorpay-order blocks new checkouts with 503 during Maintenance Mode', () => {
  const fnSrc = fs.readFileSync(
    path.join(ROOT, 'supabase/functions/create-razorpay-order/index.ts'),
    'utf8'
  );
  assert.match(fnSrc, /isMaintenanceMode\s*=\s*Boolean\(val\.maintenanceMode\s*===\s*true\)/);
  assert.match(fnSrc, /status:\s*503/);
});
