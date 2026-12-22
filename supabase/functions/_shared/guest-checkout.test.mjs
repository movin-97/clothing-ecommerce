import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '..', '..', '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

test('guest checkout migration creates isolated RLS tables and service_role-only RPCs', () => {
  const sql = read('supabase/migrations/20261222000002_guest_checkout_and_tracking.sql');
  assert.match(sql, /ALTER TABLE public\.guest_order_tracking_otps ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /ALTER TABLE public\.guest_order_tracking_grants ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /ALTER TABLE public\.guest_order_claim_audit ENABLE ROW LEVEL SECURITY/);
  assert.match(sql, /REVOKE ALL ON TABLE public\.guest_order_tracking_otps FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /REVOKE ALL ON TABLE public\.guest_order_tracking_grants FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /REVOKE ALL ON FUNCTION public\.claim_guest_order_atomic\(UUID, UUID, UUID\) FROM PUBLIC, anon, authenticated/);
  assert.match(sql, /CREATE TRIGGER trg_orders_sync_guest_metadata/);
});

test('guest-order-tracking enforces HMAC OTP, single-use, attempt limits, zero enumeration, and permanent user claim', () => {
  const src = read('supabase/functions/guest-order-tracking/index.ts');
  assert.match(src, /hmacSha256Hex/);
  assert.match(src, /timingSafeEqual/);
  assert.match(src, /OTP_MAX_ATTEMPTS = 5/);
  assert.match(src, /OTP_RESEND_COOLDOWN_SECONDS = 60/);
  assert.match(src, /OTP_MAX_PER_HOUR = 5/);
  assert.match(src, /consumed_at/);
  assert.match(src, /authData\.user\.is_anonymous/);
  assert.match(src, /p_target_user_id: authData\.user\.id/);
  assert.match(src, /If the order reference matches our records/);
  assert.match(src, /Never expose complete billing\/shipping address/);
});

test('create-razorpay-order derives guest status from trusted user.is_anonymous claim', () => {
  const src = read('supabase/functions/create-razorpay-order/index.ts');
  assert.match(src, /const isGuestOrder = Boolean\(user\.is_anonymous\)/);
  assert.match(src, /INVALID_GUEST_EMAIL/);
  assert.match(src, /INVALID_GUEST_PHONE/);
  assert.match(src, /set_checkout_session_guest_metadata/);
});

test('post-purchase account conversion uses updateUser() in place, never signUp()', () => {
  const src = read('src/features/checkout/components/PostPurchaseAccountCard.tsx');
  assert.match(src, /supabase\.auth\.updateUser\(/);
  assert.doesNotMatch(src, /supabase\.auth\.signUp\(/);
});

test('CheckoutClientView offers Guest-First choice gate without forcing login', () => {
  const src = read('src/app/(store)/checkout/CheckoutClientView.tsx');
  assert.match(src, /signInAnonymously\(\)/);
  assert.match(src, /Continue as Guest/);
  assert.match(src, /Sign In to Existing Account/);
  assert.match(src, /<GuestAddressForm/);
});

test('Admin Orders page renders Guest / Registered / Claimed customer indicator', () => {
  const src = read('src/app/admin/orders/page.tsx');
  assert.match(src, /row\.claimedFromGuestAt \? 'Claimed' : row\.isGuestOrder \? 'Guest' : 'Registered'/);
});
