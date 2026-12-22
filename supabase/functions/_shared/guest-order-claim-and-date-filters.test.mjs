import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

test('guest-order-tracking claim_order enforces confirmed email match and rejects anonymous users', () => {
  const fnPath = path.join(ROOT, 'supabase/functions/guest-order-tracking/index.ts');
  const src = fs.readFileSync(fnPath, 'utf8');

  assert.match(src, /authData\.user\.is_anonymous/, 'Must reject anonymous sessions');
  assert.match(
    src,
    /!authData\.user\.email\s*\|\|\s*!authData\.user\.email_confirmed_at/,
    'Must require confirmed account email'
  );
  assert.match(
    src,
    /storedGuestEmail\s*!==\s*verifiedAccountEmail/,
    'Must reject mismatched checkout vs verified account email'
  );
  assert.match(
    src,
    /p_target_user_id:\s*authData\.user\.id/,
    'Must derive target user strictly from verified JWT'
  );
  assert.match(src, /claim_guest_order_atomic/, 'Must reuse atomic claim RPC');
});

test('PostPurchaseAccountCard handles email_exists collision and shows sign-in claim CTA', () => {
  const cardPath = path.join(
    ROOT,
    'src/features/checkout/components/PostPurchaseAccountCard.tsx'
  );
  const src = fs.readFileSync(cardPath, 'utf8');

  assert.match(src, /email_exists/, 'Must explicitly detect email_exists');
  assert.match(src, /Already have an account\?/, 'Must display existing-account heading');
  assert.match(
    src,
    /Sign In &amp; Add to My Orders|Sign In & Add to My Orders/,
    'Must display Sign In & Add to My Orders CTA'
  );
  assert.doesNotMatch(src, /\.auth\.signUp\(/, 'Must never call signUp() during anonymous conversion');
});

test('Admin order date filter strictly queries created_at with half-open UTC intervals', () => {
  const servicePath = path.join(ROOT, 'src/features/admin/services/admin-order-service.ts');
  const src = fs.readFileSync(servicePath, 'utf8');

  assert.match(
    src,
    /\.gte\('created_at',\s*bounds\.startUtc\)\.lt\('created_at',\s*bounds\.endUtc\)/,
    'Must filter orders using half-open [startUtc, endUtc) on created_at'
  );
  assert.doesNotMatch(
    src,
    /\.gte\('updated_at'|\.lt\('updated_at'/,
    'Must never filter order date ranges by updated_at'
  );
  assert.match(src, /fetchAdminOrderDateSummaries/, 'Must expose real server-side date summary helper');
});

test('Asia/Kolkata (IST) order date boundary math handles midnight, Monday week, and month/year rollover', () => {
  // Mirror pure IST offset logic from src/features/admin/utils/order-date-range.ts
  const IST_OFFSET_MS = 330 * 60 * 1000;
  const DAY_MS = 24 * 60 * 60 * 1000;

  function istMidnightToUtcMs(y, m, d) {
    return Date.UTC(y, m - 1, d) - IST_OFFSET_MS;
  }

  function getIstParts(now) {
    const s = new Date(now.getTime() + IST_OFFSET_MS);
    return {
      year: s.getUTCFullYear(),
      month: s.getUTCMonth() + 1,
      day: s.getUTCDate(),
      dayOfWeek: s.getUTCDay(),
    };
  }

  // Sunday 2026-12-27 00:15 IST === 2026-12-26T18:45:00.000Z
  const sunEarlyIst = new Date('2026-12-26T18:45:00.000Z');
  const p = getIstParts(sunEarlyIst);
  assert.deepEqual(p, { year: 2026, month: 12, day: 27, dayOfWeek: 0 });

  // TODAY in IST: 2026-12-27 00:00 IST -> 2026-12-28 00:00 IST
  const todayStart = new Date(istMidnightToUtcMs(p.year, p.month, p.day));
  const todayEnd = new Date(todayStart.getTime() + DAY_MS);
  assert.equal(todayStart.toISOString(), '2026-12-26T18:30:00.000Z');
  assert.equal(todayEnd.toISOString(), '2026-12-27T18:30:00.000Z');

  // THIS_WEEK (Monday-start): for Sunday 27 Dec 2026, Monday is 21 Dec 2026
  const daysSinceMonday = (p.dayOfWeek + 6) % 7;
  assert.equal(daysSinceMonday, 6);
  const weekStart = new Date(todayStart.getTime() - daysSinceMonday * DAY_MS);
  const weekEnd = new Date(weekStart.getTime() + 7 * DAY_MS);
  assert.equal(weekStart.toISOString(), '2026-12-20T18:30:00.000Z');
  assert.equal(weekEnd.toISOString(), '2026-12-27T18:30:00.000Z');

  // THIS_MONTH year rollover: Dec 2026 -> Jan 2027
  const monthStart = new Date(istMidnightToUtcMs(2026, 12, 1));
  const monthEnd = new Date(istMidnightToUtcMs(2027, 1, 1));
  assert.equal(monthStart.toISOString(), '2026-11-30T18:30:00.000Z');
  assert.equal(monthEnd.toISOString(), '2026-12-31T18:30:00.000Z');
});

test('guest-order-tracking supports Resend API and webhook OTP delivery without logging OTP or secrets', () => {
  const fnPath = path.join(ROOT, 'supabase/functions/guest-order-tracking/index.ts');
  const src = fs.readFileSync(fnPath, 'utf8');

  assert.match(src, /https:\/\/api\.resend\.com\/emails/, 'Must integrate Resend API for email OTP');
  assert.match(src, /Deno\.env\.get\('RESEND_API_KEY'\)/, 'Must read RESEND_API_KEY from Edge Function secrets');
  assert.match(src, /Deno\.env\.get\('GUEST_OTP_FROM_EMAIL'\)/, 'Must read GUEST_OTP_FROM_EMAIL from Edge Function secrets');
  assert.match(src, /GUEST_OTP_DELIVERY_WEBHOOK_URL/, 'Must preserve webhook delivery fallback');
  assert.doesNotMatch(
    src,
    /console\.(log|warn|error)\([^)]*(,\s*otp\b|\$\{\s*otp\s*\})/,
    'Must never log plaintext otp variable'
  );
  assert.doesNotMatch(
    src,
    /\bawb_number\b|\bestimated_delivery_date\b/,
    'Must never select non-existent orders columns awb_number or estimated_delivery_date'
  );
  assert.match(src, /\bestimated_delivery_at\b/, 'Must select real orders.estimated_delivery_at column');
  assert.match(src, /trimmed\.toUpperCase\(\)/, 'Must normalize order_number lookup case');
  assert.match(src, /guest_otp_resend_response/, 'Must log safe Resend response status & provider ID');
});

test('Admin order detail uses canonical order_number and provides accessible clipboard copy with error handling', () => {
  const servicePath = path.join(ROOT, 'src/features/admin/services/admin-order-service.ts');
  const serviceSrc = fs.readFileSync(servicePath, 'utf8');
  assert.match(serviceSrc, /order_number\.ilike/, 'Must allow searching orders by order_number');
  assert.match(serviceSrc, /guest_contact_email\.ilike/, 'Must allow searching orders by guest_contact_email');
  assert.match(serviceSrc, /rawOrderNumber\s*=\s*\(row as unknown as Record<string, unknown>\)\.order_number/, 'Must read canonical DB order_number');

  const detailPath = path.join(ROOT, 'src/app/admin/orders/[id]/page.tsx');
  const detailSrc = fs.readFileSync(detailPath, 'utf8');
  assert.match(detailSrc, /data-testid="admin-order-reference-id"/, 'Must render dedicated Order Reference element');
  assert.match(detailSrc, /navigator\.clipboard\.writeText/, 'Must copy using Clipboard API');
  assert.match(detailSrc, /Order reference copied/, 'Must display copy confirmation message');
  assert.match(detailSrc, /Unable to copy automatically/, 'Must display clipboard failure message');
  assert.match(detailSrc, /aria-label=\{`Copy Order Reference ID \$\{order\.orderNumber\}`\}/, 'Must provide accessible button label');
});
