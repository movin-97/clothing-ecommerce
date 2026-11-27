import 'server-only';
// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM
// Staff RBAC & Authorization Guard (Elavin Fashion Hub)
// ==============================================================================

import type { StaffCustomClaims, Permission, StaffRole } from '@/types';
import { getSupabaseAdminClient } from './admin';

export class AuthorizationError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 403
  ) {
    super(message);
    this.name = 'AuthorizationError';
  }
}

/**
 * Enforces programmatic staff authorization for privileged operations.
 * Essential when using Supabase Admin client which bypasses Row Level Security.
 */
export function assertStaffAuthorization(
  claims: StaffCustomClaims | undefined | null,
  requiredPermission: Permission
): boolean {
  if (!claims || !claims.isStaff) {
    throw new AuthorizationError(
      'Authentication required. User is not an authorized staff member.',
      401
    );
  }

  // SuperAdmin possesses global administrative authority
  if (claims.role === 'SuperAdmin') {
    return true;
  }

  // Verify specific functional permission
  if (!claims.permissions || !claims.permissions.includes(requiredPermission)) {
    throw new AuthorizationError(
      `Permission denied. Staff role '${claims.role}' lacks required permission '${requiredPermission}'.`,
      403
    );
  }

  return true;
}

/**
 * Verifies staff status and retrieves active staff role and permissions
 * from the database using the privileged Supabase Admin client.
 */
export async function getStaffClaims(userId: string): Promise<StaffCustomClaims | null> {
  const admin = getSupabaseAdminClient();
  if (!admin) return null;

  try {
    const { data, error } = await admin
      .from('staff_roles')
      .select('*')
      .eq('user_id', userId)
      .maybeSingle();

    if (error) {
      console.error('[AuthGuard] Database error fetching staff claims:', error);
      return null;
    }

    if (!data || data.is_active === false) {
      return null;
    }

    return {
      isStaff: true,
      role: data.role as StaffRole,
      permissions: (data.permissions ?? []) as Permission[],
    };
  } catch {
    return null;
  }
}
