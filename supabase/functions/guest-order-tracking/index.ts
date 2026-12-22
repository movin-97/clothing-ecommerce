// ==============================================================================
// ELAVIN FASHION HUB — Supabase Edge Function: guest-order-tracking
// Cross-Device Guest Order Tracking (Keyed-HMAC OTP + Single-Use Grants)
// & Verified Guest-to-Registered Order Claiming
// ==============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { buildCorsHeaders } from '../_shared/cors.ts';

const OTP_TTL_MINUTES = 10;
const OTP_RESEND_COOLDOWN_SECONDS = 60;
const OTP_MAX_PER_HOUR = 5;
const OTP_MAX_ATTEMPTS = 5;
const TRACK_GRANT_TTL_MINUTES = 30;
const CLAIM_GRANT_TTL_MINUTES = 15;

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i += 1) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(message));
  return Array.from(new Uint8Array(sig))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function sha256Hex(message: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(message));
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateNumericOtp(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  return String(bytes[0] % 1_000_000).padStart(6, '0');
}

function generateOpaqueToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function normalizeEmail(input: string): string {
  return input.trim().toLowerCase();
}

function normalizePhone(input: string): string {
  const digits = input.replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function maskDestination(channel: 'email' | 'phone', contact: string): string {
  if (channel === 'email') {
    const [local, domain] = contact.split('@');
    if (!local || !domain) return '***';
    return `${local.slice(0, 2)}***@${domain}`;
  }
  return `******${contact.slice(-4)}`;
}

interface OrderRecord {
  id: string;
  order_number?: string | null;
  created_at: string;
  payment_status: string;
  order_status: string;
  items: unknown;
  estimated_total?: number | null;
  courier_name?: string | null;
  tracking_number?: string | null;
  estimated_delivery_at?: string | null;
  is_guest_order?: boolean | null;
  guest_contact_email?: string | null;
  guest_contact_phone?: string | null;
  delivery_address?: Record<string, unknown> | null;
}

function buildMinimalTrackingSummary(order: OrderRecord) {
  const rawItems = Array.isArray(order.items) ? order.items : [];
  const items = rawItems.map((item) => {
    const row = item as Record<string, unknown>;
    return {
      name: String(row.name || 'Garment'),
      size: String(row.selectedSize || row.size || ''),
      color: String(row.selectedColor || row.color || ''),
      quantity: Number(row.quantity || 1),
      image: typeof row.image === 'string' ? row.image : '',
    };
  });

  // Never expose complete billing/shipping address, email, or phone here.
  return {
    orderId: order.id,
    orderReference: order.order_number || order.id,
    orderDate: order.created_at,
    paymentStatus: order.payment_status,
    fulfillmentStatus: order.order_status,
    totalAmount: Number(order.estimated_total || 0),
    currency: 'INR',
    courierName: order.courier_name || null,
    trackingNumber: order.tracking_number || null,
    estimatedDeliveryDate: order.estimated_delivery_at || null,
    items,
  };
}

function matchesOriginalContact(order: OrderRecord, contactRaw: string): {
  matched: boolean;
  channel: 'email' | 'phone';
  normalized: string;
} {
  const trimmed = contactRaw.trim();
  const isEmail = trimmed.includes('@');
  if (isEmail) {
    const normalized = normalizeEmail(trimmed);
    const stored = normalizeEmail(String(order.guest_contact_email || order.delivery_address?.email || ''));
    return { matched: Boolean(stored) && stored === normalized, channel: 'email', normalized };
  }
  const normalized = normalizePhone(trimmed);
  const stored = normalizePhone(
    String(order.guest_contact_phone || order.delivery_address?.phone || order.delivery_address?.phoneNumber || '')
  );
  return {
    matched: normalized.length === 10 && Boolean(stored) && stored === normalized,
    channel: 'phone',
    normalized,
  };
}

async function resolveOrderByReference(
  supabaseAdmin: ReturnType<typeof createClient>,
  orderRef: string
): Promise<{ order: OrderRecord | null; errorCode: string | null }> {
  const trimmed = orderRef.trim();
  if (!trimmed) return { order: null, errorCode: null };

  const query = supabaseAdmin
    .from('orders')
    .select(
      'id, order_number, created_at, payment_status, order_status, items, estimated_total, courier_name, tracking_number, estimated_delivery_at, is_guest_order, guest_contact_email, guest_contact_phone, delivery_address'
    );

  const { data, error } = isUuid(trimmed)
    ? await query.eq('id', trimmed).maybeSingle()
    : await query.eq('order_number', trimmed.toUpperCase()).maybeSingle();

  if (error) {
    console.error('[guest-order-tracking] order_lookup_error', { code: error.code });
    return { order: null, errorCode: error.code || 'LOOKUP_ERROR' };
  }

  return { order: (data as OrderRecord | null) ?? null, errorCode: null };
}

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  const json = (body: Record<string, unknown>, status = 200) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
    });

  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const otpSecret = Deno.env.get('GUEST_OTP_SECRET') ?? '';

    if (!supabaseUrl || !serviceRoleKey) {
      return json({ error: 'Service temporarily unavailable.' }, 500);
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body.action !== 'string') {
      return json({ error: 'Invalid request payload.' }, 400);
    }

    const action = body.action;

    // ------------------------------------------------------------------
    // 1. REQUEST OTP (Generic zero-enumeration response)
    // ------------------------------------------------------------------
    if (action === 'request_otp') {
      if (!otpSecret || otpSecret.length < 16) {
        console.error('[guest-order-tracking] GUEST_OTP_SECRET is not configured.');
        return json({ error: 'Verification service is temporarily unavailable.' }, 503);
      }

      const orderReference = String(body.orderReference || '').trim();
      const contact = String(body.contact || '').trim();
      if (!orderReference || !contact) {
        return json({ error: 'Order reference and checkout email or mobile number are required.' }, 400);
      }

      console.info(JSON.stringify({ event: 'guest_otp_request_received', isUuid: isUuid(orderReference) }));

      const genericSuccess = {
        success: true,
        message: 'If the order reference matches our records, a one-time verification code has been sent to the original checkout contact.',
      };

      const { order, errorCode: lookupErrorCode } = await resolveOrderByReference(
        supabaseAdmin,
        orderReference
      );
      console.info(
        JSON.stringify({
          event: 'guest_otp_order_lookup_completed',
          found: Boolean(order),
          errorCode: lookupErrorCode,
        })
      );
      if (!order) {
        return json(genericSuccess, 200);
      }

      const match = matchesOriginalContact(order, contact);
      console.info(
        JSON.stringify({
          event: 'guest_otp_recipient_resolved',
          matched: match.matched,
          channel: match.channel,
        })
      );
      if (!match.matched) {
        return json(genericSuccess, 200);
      }

      const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
      const { data: recentOtps, error: recentErr } = await supabaseAdmin
        .from('guest_order_tracking_otps')
        .select('id, created_at')
        .eq('order_id', order.id)
        .gte('created_at', oneHourAgo)
        .order('created_at', { ascending: false });

      if (recentErr) {
        console.error(JSON.stringify({ event: 'guest_otp_rate_check_error', code: recentErr.code }));
      }
      if (recentOtps && recentOtps.length >= OTP_MAX_PER_HOUR) {
        console.info(JSON.stringify({ event: 'guest_otp_rate_limited', reason: 'hourly_cap' }));
        return json(genericSuccess, 200);
      }
      if (recentOtps && recentOtps[0]) {
        const lastSentMs = new Date(String(recentOtps[0].created_at)).getTime();
        if (Date.now() - lastSentMs < OTP_RESEND_COOLDOWN_SECONDS * 1000) {
          console.info(JSON.stringify({ event: 'guest_otp_rate_limited', reason: 'resend_cooldown' }));
          return json(genericSuccess, 200);
        }
      }

      const otp = generateNumericOtp();
      const otpHash = await hmacSha256Hex(otpSecret, `${order.id}:${match.channel}:${otp}`);
      const expiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000).toISOString();

      const { error: insertErr } = await supabaseAdmin.from('guest_order_tracking_otps').insert({
        order_id: order.id,
        channel: match.channel,
        destination_masked: maskDestination(match.channel, match.normalized),
        otp_hash: otpHash,
        attempts: 0,
        max_attempts: OTP_MAX_ATTEMPTS,
        expires_at: expiresAt,
      });

      if (insertErr) {
        console.error(JSON.stringify({ event: 'guest_otp_insert_failed', code: insertErr.code }));
        return json(genericSuccess, 200);
      }

      // Dispatch notification via configured email provider (Resend API) or webhook
      // without ever logging plaintext OTP, email address, or credentials.
      const resendApiKey = Deno.env.get('RESEND_API_KEY') || '';
      const resendFromEmail = Deno.env.get('GUEST_OTP_FROM_EMAIL') || '';
      const deliveryWebhook = Deno.env.get('GUEST_OTP_DELIVERY_WEBHOOK_URL') || '';
      const orderRefDisplay = String(order.order_number || order.id);

      if (match.channel === 'email' && resendApiKey && resendFromEmail) {
        console.info(JSON.stringify({ event: 'guest_otp_resend_attempt_started' }));
        try {
          const emailRes = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${resendApiKey}`,
            },
            body: JSON.stringify({
              from: resendFromEmail,
              to: [match.normalized],
              subject: `Your Elavin Fashion Hub verification code (${orderRefDisplay})`,
              text: [
                `Your one-time verification code for order ${orderRefDisplay} is: ${otp}`,
                '',
                `This code expires in ${OTP_TTL_MINUTES} minutes. Do not share it with anyone.`,
                'If you did not request this code, you can safely ignore this email.',
              ].join('\n'),
              html: `
                <div style="font-family: Georgia, serif; color: #141413; max-width: 480px; margin: 0 auto; padding: 24px; border: 1px solid #E8E5DF; background: #FBFBF9;">
                  <p style="font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase; color: #9E8975; margin: 0 0 12px;">Elavin Fashion Hub</p>
                  <h2 style="font-size: 20px; font-weight: normal; margin: 0 0 12px;">Order Verification Code</h2>
                  <p style="font-family: sans-serif; font-size: 13px; color: #55534E; line-height: 1.5; margin: 0 0 16px;">
                    Use the one-time code below to verify your email for order <strong>${orderRefDisplay}</strong>.
                  </p>
                  <div style="font-family: monospace; font-size: 28px; letter-spacing: 0.25em; font-weight: bold; color: #141413; background: #FFFFFF; border: 1px solid #E8E5DF; padding: 14px 16px; text-align: center; margin-bottom: 16px;">
                    ${otp}
                  </div>
                  <p style="font-family: sans-serif; font-size: 12px; color: #706E6B; margin: 0;">
                    This code expires in ${OTP_TTL_MINUTES} minutes. If you did not request this code, you can safely ignore this email.
                  </p>
                </div>
              `,
            }),
          });
          const emailPayload = (await emailRes.json().catch(() => ({}))) as {
            id?: string;
            name?: string;
            statusCode?: number;
          };
          if (!emailRes.ok) {
            console.error(
              JSON.stringify({
                event: 'guest_otp_resend_failed',
                status: emailRes.status,
                errorName: emailPayload.name || null,
              })
            );
          } else {
            console.info(
              JSON.stringify({
                event: 'guest_otp_resend_response',
                status: emailRes.status,
                providerEmailId: emailPayload.id || null,
              })
            );
          }
        } catch {
          console.error(
            JSON.stringify({
              event: 'guest_otp_resend_failed',
              status: null,
              errorName: 'FETCH_EXCEPTION',
            })
          );
        }
      } else if (deliveryWebhook) {
        try {
          const webhookRes = await fetch(deliveryWebhook, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              ...(Deno.env.get('GUEST_OTP_DELIVERY_SECRET')
                ? { Authorization: `Bearer ${Deno.env.get('GUEST_OTP_DELIVERY_SECRET')}` }
                : {}),
            },
            body: JSON.stringify({
              channel: match.channel,
              destination: match.normalized,
              orderReference: orderRefDisplay,
              otp,
              expiresInMinutes: OTP_TTL_MINUTES,
            }),
          });
          if (!webhookRes.ok) {
            console.error(
              JSON.stringify({
                event: 'guest_otp_webhook_failed',
                status: webhookRes.status,
              })
            );
          }
        } catch {
          console.error(JSON.stringify({ event: 'guest_otp_webhook_failed', status: null }));
        }
      } else {
        console.warn(
          JSON.stringify({
            event: 'guest_otp_no_delivery_provider',
            hasResendKey: Boolean(resendApiKey),
            hasFromEmail: Boolean(resendFromEmail),
            hasWebhook: Boolean(deliveryWebhook),
            channel: match.channel,
          })
        );
      }

      return json(genericSuccess, 200);
    }

    // ------------------------------------------------------------------
    // 2. VERIFY OTP -> Issue single-order TRACK or CLAIM grant
    // ------------------------------------------------------------------
    if (action === 'verify_otp') {
      if (!otpSecret || otpSecret.length < 16) {
        return json({ error: 'Verification service is temporarily unavailable.' }, 503);
      }

      const orderReference = String(body.orderReference || '').trim();
      const contact = String(body.contact || '').trim();
      const otp = String(body.otp || '').replace(/\D/g, '');
      const purpose = body.purpose === 'CLAIM' ? 'CLAIM' : 'TRACK';

      if (!orderReference || !contact || otp.length !== 6) {
        return json({ error: 'Order reference, checkout contact, and 6-digit code are required.' }, 400);
      }

      const { order } = await resolveOrderByReference(supabaseAdmin, orderReference);
      if (!order) {
        return json({ error: 'Invalid or expired verification code.' }, 401);
      }

      const match = matchesOriginalContact(order, contact);
      if (!match.matched) {
        return json({ error: 'Invalid or expired verification code.' }, 401);
      }

      const { data: otpRow } = await supabaseAdmin
        .from('guest_order_tracking_otps')
        .select('*')
        .eq('order_id', order.id)
        .eq('channel', match.channel)
        .is('consumed_at', null)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!otpRow) {
        return json({ error: 'Invalid or expired verification code.' }, 401);
      }

      if (new Date(String(otpRow.expires_at)).getTime() <= Date.now()) {
        return json({ error: 'Verification code has expired. Please request a new code.' }, 401);
      }

      const attempts = Number(otpRow.attempts || 0);
      const maxAttempts = Number(otpRow.max_attempts || OTP_MAX_ATTEMPTS);
      if (attempts >= maxAttempts) {
        return json({ error: 'Too many invalid attempts. Please request a new code.' }, 429);
      }

      const expectedHash = await hmacSha256Hex(otpSecret, `${order.id}:${match.channel}:${otp}`);
      const isValid = timingSafeEqual(expectedHash, String(otpRow.otp_hash));

      if (!isValid) {
        await supabaseAdmin
          .from('guest_order_tracking_otps')
          .update({ attempts: attempts + 1 })
          .eq('id', otpRow.id);
        return json({ error: 'Invalid or expired verification code.' }, 401);
      }

      // Mark OTP single-use consumed
      await supabaseAdmin
        .from('guest_order_tracking_otps')
        .update({ consumed_at: new Date().toISOString() })
        .eq('id', otpRow.id);

      const token = generateOpaqueToken();
      const tokenHash = await sha256Hex(token);
      const ttlMinutes = purpose === 'CLAIM' ? CLAIM_GRANT_TTL_MINUTES : TRACK_GRANT_TTL_MINUTES;
      const expiresAt = new Date(Date.now() + ttlMinutes * 60 * 1000).toISOString();

      await supabaseAdmin.from('guest_order_tracking_grants').insert({
        order_id: order.id,
        token_hash: tokenHash,
        purpose,
        expires_at: expiresAt,
      });

      return json({
        success: true,
        trackingToken: token,
        purpose,
        expiresAt,
        ...(purpose === 'TRACK' ? { order: buildMinimalTrackingSummary(order) } : { orderId: order.id }),
      });
    }

    // ------------------------------------------------------------------
    // 3. GET STATUS (Requires active TRACK grant token)
    // ------------------------------------------------------------------
    if (action === 'get_status') {
      const trackingToken = String(body.trackingToken || '').trim();
      if (!trackingToken || trackingToken.length < 32) {
        return json({ error: 'Valid tracking session required.' }, 401);
      }

      const tokenHash = await sha256Hex(trackingToken);
      const { data: grant } = await supabaseAdmin
        .from('guest_order_tracking_grants')
        .select('id, order_id, purpose, expires_at, revoked_at')
        .eq('token_hash', tokenHash)
        .maybeSingle();

      if (
        !grant ||
        grant.purpose !== 'TRACK' ||
        grant.revoked_at !== null ||
        new Date(String(grant.expires_at)).getTime() <= Date.now()
      ) {
        return json({ error: 'Tracking session expired or revoked. Please verify again.' }, 401);
      }

      const { data: order } = await supabaseAdmin
        .from('orders')
        .select(
          'id, order_number, created_at, payment_status, order_status, items, estimated_total, courier_name, tracking_number, estimated_delivery_at'
        )
        .eq('id', grant.order_id)
        .maybeSingle();

      if (!order) {
        return json({ error: 'Order not found.' }, 404);
      }

      return json({ success: true, order: buildMinimalTrackingSummary(order as OrderRecord) });
    }

    // ------------------------------------------------------------------
    // 4. REVOKE TRACKING GRANT
    // ------------------------------------------------------------------
    if (action === 'revoke') {
      const trackingToken = String(body.trackingToken || '').trim();
      if (trackingToken) {
        const tokenHash = await sha256Hex(trackingToken);
        await supabaseAdmin
          .from('guest_order_tracking_grants')
          .update({ revoked_at: new Date().toISOString() })
          .eq('token_hash', tokenHash);
      }
      return json({ success: true });
    }

    // ------------------------------------------------------------------
    // 5. CLAIM GUEST ORDER (Requires permanent authenticated user + CLAIM grant)
    // ------------------------------------------------------------------
    if (action === 'claim_order') {
      const authHeader = req.headers.get('Authorization') || '';
      const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
      if (!jwt) {
        return json({ error: 'Sign in to your registered account to claim this order.' }, 401);
      }

      const { data: authData, error: authErr } = await supabaseAdmin.auth.getUser(jwt);
      if (authErr || !authData?.user) {
        return json({ error: 'Invalid or expired session.' }, 401);
      }

      if (authData.user.is_anonymous) {
        return json({ error: 'Guest sessions cannot claim orders. Please sign in to a permanent account.' }, 403);
      }

      if (!authData.user.email || !authData.user.email_confirmed_at) {
        return json({ error: 'Please verify your account email address before claiming a guest order.' }, 403);
      }

      const claimToken = String(body.claimToken || '').trim();
      if (!claimToken || claimToken.length < 32) {
        return json({ error: 'Valid claim verification token is required.' }, 400);
      }

      const tokenHash = await sha256Hex(claimToken);
      const { data: grant } = await supabaseAdmin
        .from('guest_order_tracking_grants')
        .select('id, order_id, purpose, expires_at, revoked_at')
        .eq('token_hash', tokenHash)
        .maybeSingle();

      if (
        !grant ||
        grant.purpose !== 'CLAIM' ||
        grant.revoked_at !== null ||
        new Date(String(grant.expires_at)).getTime() <= Date.now()
      ) {
        return json({ error: 'Invalid or expired claim authorization.' }, 401);
      }

      // Defense-in-depth: confirm target order is an unclaimed guest order whose
      // original checkout email matches the authenticated user's verified email.
      const { data: targetOrder } = await supabaseAdmin
        .from('orders')
        .select('id, is_guest_order, claimed_from_guest_at, guest_contact_email, delivery_address')
        .eq('id', grant.order_id)
        .maybeSingle();

      if (!targetOrder || !targetOrder.is_guest_order) {
        return json({ error: 'Order is not eligible for guest claim.' }, 400);
      }

      if (targetOrder.claimed_from_guest_at) {
        return json({ error: 'Order has already been claimed.' }, 409);
      }

      const orderAddr = (targetOrder.delivery_address || {}) as Record<string, unknown>;
      const storedGuestEmail = normalizeEmail(
        String(targetOrder.guest_contact_email || orderAddr.email || '')
      );
      const verifiedAccountEmail = normalizeEmail(authData.user.email);

      if (!storedGuestEmail || storedGuestEmail !== verifiedAccountEmail) {
        return json(
          { error: 'This order can only be claimed by the verified account matching the original checkout email.' },
          403
        );
      }

      const { data: claimRes, error: claimErr } = await supabaseAdmin.rpc('claim_guest_order_atomic', {
        p_order_id: grant.order_id,
        p_target_user_id: authData.user.id,
        p_grant_id: grant.id,
      });

      if (claimErr || !claimRes?.success) {
        return json({ error: String(claimRes?.error || 'Order could not be claimed.') }, 400);
      }

      return json({ success: true, orderId: grant.order_id });
    }

    return json({ error: 'Unsupported action.' }, 400);
  } catch (err) {
    console.error('[guest-order-tracking] Unhandled error:', err);
    return json({ error: 'Internal server error' }, 500);
  }
});
