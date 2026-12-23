import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..', '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('stock_movements migration drops permissive USING (true) / WITH CHECK (true) policies', () => {
  const sql = read('supabase/migrations/20261222000001_security_audit_rls_hardening.sql');
  const sqlBody = sql.replace(/^--.*$/gm, '');
  assert.match(sqlBody, /DROP POLICY IF EXISTS "staff_read_stock_movements" ON public\.stock_movements/);
  assert.match(sqlBody, /DROP POLICY IF EXISTS "staff_insert_stock_movements" ON public\.stock_movements/);
  assert.match(sqlBody, /public\.is_staff\(auth\.uid\(\)\)/);
  assert.match(sqlBody, /public\.has_permission\('INVENTORY_ADJUST', auth\.uid\(\)\)/);
  assert.doesNotMatch(sqlBody, /USING\s*\(\s*true\s*\)/i);
  assert.doesNotMatch(sqlBody, /WITH CHECK\s*\(\s*true\s*\)/i);
});

test('invite-staff-member blocks non-SuperAdmin custom permissions and SuperAdmin overwrites', () => {
  const src = read('supabase/functions/invite-staff-member/index.ts');
  assert.match(src, /isSuperAdmin && Array\.isArray\(permissions\)/);
  assert.match(src, /password\.length < 12/);
  assert.match(src, /only a SuperAdmin can modify a SuperAdmin account/);
  assert.doesNotMatch(src, /JSON\.stringify\(\{ error: message \}\)/);
});

test('sync-razorpay-payment validates order_id, amount, and INR currency for captured payments', () => {
  const src = read('supabase/functions/sync-razorpay-payment/index.ts');
  const matches = src.match(/Captured payment does not match the order amount, currency, or order ID\./g) || [];
  assert.equal(matches.length, 2, 'Both captured reconciliation branches must enforce match checks');
  assert.doesNotMatch(src, /JSON\.stringify\(\{ error: message \}\)/);
});

test('verify-razorpay-payment legacy branch enforces order_id, INR currency, and amount match', () => {
  const src = read('supabase/functions/verify-razorpay-payment/index.ts');
  assert.match(src, /captured\.order_id === order\.razorpay_order_id/);
  assert.match(src, /String\(captured\.currency\)\.toUpperCase\(\) === 'INR'/);
  assert.doesNotMatch(src, /JSON\.stringify\(\{ error: message \}\)/);
});

test('razorpay-webhook avoids .or() string interpolation and checks INR currency on legacy fallback', () => {
  const src = read('supabase/functions/razorpay-webhook/index.ts');
  assert.doesNotMatch(src, /\.or\(`id\.eq\.\$\{eventId\}/);
  assert.match(src, /paidCurrency === 'INR'/);
  assert.match(src, /\^\[a-zA-Z0-9_\.-\]\{1,128\}\$/);
});

test('download-invoice-pdf restricts staff access by role/permission and blocks unsafe logo URLs', () => {
  const src = read('supabase/functions/download-invoice-pdf/index.ts');
  assert.match(src, /parsedLogoUrl\.protocol !== 'https:' \|\| isPrivateHost/);
  assert.match(src, /ORDER_VIEW/);
  assert.match(src, /FINANCE_REPORT_VIEW/);
});

test('next.config.ts sets security headers and removes wildcard HTTP/HTTPS remotePatterns', () => {
  const src = read('next.config.ts');
  assert.match(src, /X-Content-Type-Options/);
  assert.match(src, /X-Frame-Options/);
  assert.match(src, /Strict-Transport-Security/);
  assert.match(src, /Permissions-Policy/);
  assert.doesNotMatch(src, /hostname:\s*'\*\*'/);
  assert.doesNotMatch(src, /protocol:\s*'http'/);
});

test('storage validation fails closed on empty MIME type and checks path traversal', () => {
  const src = read('src/lib/supabase/storage.ts');
  assert.match(src, /if \(!file\.type \|\| !config\.allowedMimeTypes\.includes\(file\.type\)\)/);
  assert.match(src, /assertSafeStoragePath\(path\)/);
});

test('ProtectedRoute delegates open-redirect validation to sanitizeInternalRedirectPath', () => {
  const src = read('src/features/authentication/components/ProtectedRoute.tsx');
  assert.match(src, /return sanitizeInternalRedirectPath\(url, defaultUrl\);/);
});

test('.gitignore ignores .env and .env.* while keeping .env.example', () => {
  const src = read('.gitignore');
  assert.match(src, /^\.env$/m);
  assert.match(src, /^\.env\.\*$/m);
  assert.match(src, /^!\.env\.example$/m);
});

test('src/proxy.ts enforces server-side session refresh and /admin + /account guards', () => {
  const src = read('src/proxy.ts');
  assert.match(src, /export async function proxy\(request: NextRequest\)/);
  assert.match(src, /supabase\.auth\.getUser\(\)/);
  assert.match(src, /isAdminRoute = pathname === '\/admin' \|\| pathname\.startsWith\('\/admin\/'\)/);
  assert.match(src, /ADMIN_EXEMPT_PATHS\.includes\(pathname\)/);
  assert.match(src, /canAccessAdminRoute\(staff, pathname\)/);
  assert.match(src, /from\('staff_roles'\)/);
  assert.match(src, /needsAccountGuard = pathname === '\/account' \|\| pathname\.startsWith\('\/account\/'\)/);
});

test('authenticated Edge Functions use exact-origin buildCorsHeaders helper instead of wildcard', () => {
  const helper = read('supabase/functions/_shared/cors.ts');
  assert.match(helper, /export function buildCorsHeaders/);
  assert.match(helper, /ALLOWED_ORIGIN/);
  for (const fn of [
    'create-razorpay-order',
    'verify-razorpay-payment',
    'process-razorpay-refund',
    'sync-razorpay-payment',
    'invite-staff-member',
    'download-invoice-pdf',
  ]) {
    const src = read(`supabase/functions/${fn}/index.ts`);
    assert.match(src, /buildCorsHeaders\(req/, `${fn} must call buildCorsHeaders(req)`);
    assert.doesNotMatch(src, /'Access-Control-Allow-Origin': '\*'/, `${fn} must not use wildcard CORS`);
  }
});

test('brand-assets disallows SVG uploads and store_settings restricts public SELECT keys', () => {
  const storage = read('src/lib/supabase/storage.ts');
  assert.doesNotMatch(storage, /image\/svg\+xml/);
  const cfg = read('supabase/config.toml');
  assert.doesNotMatch(cfg, /image\/svg\+xml/);
  const sql = read('supabase/migrations/20261222000001_security_audit_rls_hardening.sql');
  assert.match(sql, /key IN \('general', 'shipping', 'tax'\)/);
  assert.match(sql, /WHERE id = 'brand-assets'/);
});
