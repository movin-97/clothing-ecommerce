import 'server-only';
// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM
// Supabase Admin Client for Privileged Server Operations (Elavin Fashion Hub)
// ==============================================================================

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let adminInstance: SupabaseClient | null = null;

/**
 * Returns a privileged Supabase client utilizing the service role key.
 * Bypasses Row Level Security (RLS).
 * MUST ONLY be called after verifying staff role and authorization claims.
 * Strictly guarded with 'server-only'.
 */
export function getSupabaseAdminClient(): SupabaseClient | null {
  if (adminInstance) {
    return adminInstance;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    console.warn(
      '[Supabase Admin] Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.'
    );
    return null;
  }

  adminInstance = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });

  return adminInstance;
}
