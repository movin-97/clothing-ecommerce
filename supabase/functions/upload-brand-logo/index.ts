// ==============================================================================
// ELAVIN FASHION HUB — Supabase Edge Function: upload-brand-logo
// Privileged, server-side sanitized Brand Logo uploader for 'brand-assets'.
// Enforces:
//   - Authenticated staff JWT
//   - SuperAdmin OR STORE_SETTINGS_EDIT permission (strict default-deny)
//   - Strict XML allowlist validation & re-serialization for SVG logos
//   - Magic-byte verification for PNG, JPEG/JPG, and WebP logos
//   - Safe server-generated object paths under logos/
// ==============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { buildCorsHeaders } from '../_shared/cors.ts';
import { validateAndSanitizeSvg } from '../_shared/svg-sanitizer.ts';

const MAX_SVG_BYTES = 2 * 1024 * 1024; // 2 MB
const MAX_RASTER_BYTES = 5 * 1024 * 1024; // 5 MB

function matchesPng(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  );
}

function matchesJpeg(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
}

function matchesWebp(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && // R
    bytes[1] === 0x49 && // I
    bytes[2] === 0x46 && // F
    bytes[3] === 0x46 && // F
    bytes[8] === 0x57 && // W
    bytes[9] === 0x45 && // E
    bytes[10] === 0x42 && // B
    bytes[11] === 0x50 // P
  );
}

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req);
  const json = (payload: Record<string, unknown>, status = 200) =>
    new Response(JSON.stringify(payload), {
      status,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed' }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

    if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
      return json({ error: 'Server misconfiguration: missing Supabase credentials.' }, 500);
    }

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return json({ error: 'Missing Authorization header.' }, 401);
    }

    const supabaseClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const {
      data: { user },
      error: authError,
    } = await supabaseClient.auth.getUser();

    if (authError || !user) {
      return json({ error: 'Unauthorized: invalid or expired session.' }, 401);
    }

    const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey);
    const { data: callerRole, error: roleError } = await supabaseAdmin
      .from('staff_roles')
      .select('role, permissions, is_active')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .maybeSingle();

    if (roleError || !callerRole) {
      return json({ error: 'Forbidden: caller is not active staff.' }, 403);
    }

    const isSuperAdmin = callerRole.role === 'SuperAdmin';
    const hasEditPerm =
      Array.isArray(callerRole.permissions) &&
      callerRole.permissions.includes('STORE_SETTINGS_EDIT');

    if (!isSuperAdmin && !hasEditPerm) {
      return json({ error: 'Forbidden: caller lacks STORE_SETTINGS_EDIT permission.' }, 403);
    }

    const formData = await req.formData();
    const file = formData.get('file');
    if (!(file instanceof File)) {
      return json({ error: 'Logo file is required.' }, 400);
    }

    const fileNameLower = (file.name || '').toLowerCase();
    const mimeLower = (file.type || '').toLowerCase();
    const isSvg = mimeLower === 'image/svg+xml' || fileNameLower.endsWith('.svg');

    let uploadBytes: Uint8Array;
    let contentType: string;
    let ext: string;

    if (isSvg) {
      if (file.size > MAX_SVG_BYTES) {
        return json({ error: 'SVG logo must be 2 MB or smaller.' }, 400);
      }
      const rawText = await file.text();
      const result = validateAndSanitizeSvg(rawText);
      if (!result.valid || !result.sanitizedSvg) {
        return json({ error: result.error || 'SVG failed security validation.' }, 400);
      }
      uploadBytes = new TextEncoder().encode(result.sanitizedSvg);
      contentType = 'image/svg+xml';
      ext = 'svg';
    } else {
      if (file.size > MAX_RASTER_BYTES) {
        return json({ error: 'Logo image must be 5 MB or smaller.' }, 400);
      }
      const rawBytes = new Uint8Array(await file.arrayBuffer());
      if (matchesPng(rawBytes)) {
        contentType = 'image/png';
        ext = 'png';
      } else if (matchesJpeg(rawBytes)) {
        contentType = 'image/jpeg';
        ext = 'jpg';
      } else if (matchesWebp(rawBytes)) {
        contentType = 'image/webp';
        ext = 'webp';
      } else {
        return json(
          { error: 'Unsupported logo format. Allowed: SVG, PNG, JPG/JPEG, WebP.' },
          400
        );
      }
      uploadBytes = rawBytes;
    }

    const objectPath = `logos/brand-logo-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
    const { data: uploaded, error: uploadError } = await supabaseAdmin.storage
      .from('brand-assets')
      .upload(objectPath, uploadBytes, {
        contentType,
        cacheControl: '3600',
        upsert: false,
      });

    if (uploadError || !uploaded) {
      console.error('[upload-brand-logo] Storage upload failed:', uploadError?.message);
      return json({ error: 'Failed to store uploaded brand logo.' }, 500);
    }

    const { data: publicUrlData } = supabaseAdmin.storage
      .from('brand-assets')
      .getPublicUrl(uploaded.path);

    return json({
      success: true,
      path: uploaded.path,
      publicUrl: publicUrlData.publicUrl,
      contentType,
    });
  } catch (err) {
    console.error('[upload-brand-logo] Unhandled error:', err);
    return json({ error: 'Internal server error' }, 500);
  }
});
