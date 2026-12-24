'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Staff Authentication & RBAC Session Context
// Strict Default-Deny Permission Evaluation + Live Revocation Refresh
// ==============================================================================

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  canAccessAdminRoute,
  getFirstPermittedAdminRoute,
  hasStrictPermission,
  resolveEffectivePermissions,
  type RouteAccessDecision,
  type StaffAccessIdentity,
  type StaffRoleRowLike,
} from '@/lib/rbac/admin-permissions';
import type { StaffRole, Permission } from '@/types';

export interface StaffUserProfile {
  id: string;
  email: string;
  displayName: string;
  role: StaffRole;
  customRoleId?: string | null;
  customRoleName?: string | null;
  permissions: Permission[];
}

interface StaffAuthContextValue {
  staffUser: StaffUserProfile | null;
  staffIdentity: StaffAccessIdentity | null;
  isStaff: boolean;
  isSuperAdmin: boolean;
  isLoading: boolean;
  hasPermission: (permission: Permission) => boolean;
  hasAnyRole: (roles: StaffRole[]) => boolean;
  canAccessRoute: (pathname: string) => RouteAccessDecision;
  firstPermittedRoute: string;
  logout: () => Promise<void>;
  refreshStaffProfile: () => Promise<void>;
}

const StaffAuthContext = createContext<StaffAuthContextValue | undefined>(undefined);

export const StaffAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const pathname = usePathname();
  const [staffUser, setStaffUser] = useState<StaffUserProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchStaffProfile = useCallback(async (userId: string, email: string, displayName: string) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setStaffUser(null);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('staff_roles')
        .select('role, permissions, is_active, custom_role_id, custom_roles ( id, name, role_key, permissions, is_active )')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        console.error('[StaffAuth] Database error verifying staff record:', error);
        setStaffUser(null);
        return;
      }

      if (!data || data.is_active !== true) {
        setStaffUser(null);
        return;
      }

      const resolved = resolveEffectivePermissions(data as StaffRoleRowLike);

      setStaffUser({
        id: userId,
        email,
        displayName: displayName || email.split('@')[0],
        role: data.role as StaffRole,
        customRoleId: resolved.customRoleId,
        customRoleName: resolved.customRoleName,
        permissions: resolved.permissions,
      });
    } catch (err) {
      console.warn('[StaffAuth] Error fetching staff permissions:', err);
      setStaffUser(null);
    }
  }, []);

  const refreshStaffProfile = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const email = user.email || '';
        const name = (user.user_metadata?.displayName || user.user_metadata?.full_name || '') as string;
        await fetchStaffProfile(user.id, email, name);
      } else {
        setStaffUser(null);
      }
    } catch {
      setStaffUser(null);
    }
  }, [fetchStaffProfile]);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      queueMicrotask(() => setIsLoading(false));
      return;
    }

    // 1. Initial Session Inspection
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      if (session?.user) {
        const email = session.user.email || '';
        const name = (session.user.user_metadata?.displayName || session.user.user_metadata?.full_name || '') as string;
        await fetchStaffProfile(session.user.id, email, name);
      } else {
        setStaffUser(null);
      }
      setIsLoading(false);
    });

    // 2. Realtime Auth State Listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        if (session?.user) {
          const email = session.user.email || '';
          const name = (session.user.user_metadata?.displayName || session.user.user_metadata?.full_name || '') as string;
          await fetchStaffProfile(session.user.id, email, name);
        } else {
          setStaffUser(null);
        }
        setIsLoading(false);
      }
    );

    // 3. Re-verify permissions on tab focus / visibility change so revocations reflect immediately
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void refreshStaffProfile();
      }
    };
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      subscription.unsubscribe();
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [fetchStaffProfile, refreshStaffProfile]);

  // 4. Re-verify permissions whenever navigating between /admin/* routes
  useEffect(() => {
    if (!staffUser || pathname === '/admin/login') return;
    queueMicrotask(() => {
      void refreshStaffProfile();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  const staffIdentity = useMemo<StaffAccessIdentity | null>(() => {
    if (!staffUser) return null;
    return {
      role: staffUser.role,
      permissions: staffUser.permissions,
      isActive: true,
    };
  }, [staffUser]);

  const hasPermission = useCallback((permission: Permission): boolean => {
    return hasStrictPermission(staffIdentity, permission);
  }, [staffIdentity]);

  const hasAnyRole = useCallback((roles: StaffRole[]): boolean => {
    if (!staffUser) return false;
    if (staffUser.role === 'SuperAdmin') return true;
    if (!Array.isArray(roles) || roles.length === 0) return false;
    return roles.includes(staffUser.role);
  }, [staffUser]);

  const canAccessRoute = useCallback((targetPath: string): RouteAccessDecision => {
    return canAccessAdminRoute(staffIdentity, targetPath);
  }, [staffIdentity]);

  const firstPermittedRoute = useMemo(() => {
    return getFirstPermittedAdminRoute(staffIdentity);
  }, [staffIdentity]);

  const logout = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setStaffUser(null);
  }, []);

  const value = useMemo(() => ({
    staffUser,
    staffIdentity,
    isStaff: Boolean(staffUser),
    isSuperAdmin: staffUser?.role === 'SuperAdmin',
    isLoading,
    hasPermission,
    hasAnyRole,
    canAccessRoute,
    firstPermittedRoute,
    logout,
    refreshStaffProfile,
  }), [
    staffUser,
    staffIdentity,
    isLoading,
    hasPermission,
    hasAnyRole,
    canAccessRoute,
    firstPermittedRoute,
    logout,
    refreshStaffProfile,
  ]);

  return (
    <StaffAuthContext.Provider value={value}>
      {children}
    </StaffAuthContext.Provider>
  );
};

export function useStaffAuth(): StaffAuthContextValue {
  const context = useContext(StaffAuthContext);
  if (!context) {
    throw new Error('useStaffAuth must be used within a StaffAuthProvider');
  }
  return context;
}
