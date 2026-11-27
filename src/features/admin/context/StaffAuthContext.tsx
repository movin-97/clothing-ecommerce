'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Staff Authentication & RBAC Session Context
// ==============================================================================

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type { StaffRole, Permission, StaffCustomClaims } from '@/types';

export interface StaffUserProfile {
  id: string;
  email: string;
  displayName: string;
  role: StaffRole;
  permissions: Permission[];
}

interface StaffAuthContextValue {
  staffUser: StaffUserProfile | null;
  isStaff: boolean;
  isSuperAdmin: boolean;
  isLoading: boolean;
  hasPermission: (permission: Permission) => boolean;
  hasAnyRole: (roles: StaffRole[]) => boolean;
  logout: () => Promise<void>;
  refreshStaffProfile: () => Promise<void>;
}

const StaffAuthContext = createContext<StaffAuthContextValue | undefined>(undefined);

export const StaffAuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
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
        .select('*')
        .eq('user_id', userId)
        .maybeSingle();

      if (error) {
        console.error('[StaffAuth] Database error verifying staff record:', error);
        setStaffUser(null);
        return;
      }

      if (!data || data.is_active === false) {
        setStaffUser(null);
        return;
      }

      setStaffUser({
        id: userId,
        email,
        displayName: displayName || email.split('@')[0],
        role: data.role as StaffRole,
        permissions: (data.permissions || []) as Permission[],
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

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchStaffProfile]);

  const hasPermission = useCallback((permission: Permission): boolean => {
    if (!staffUser) return false;
    if (staffUser.role === 'SuperAdmin') return true;
    return staffUser.permissions.includes(permission);
  }, [staffUser]);

  const hasAnyRole = useCallback((roles: StaffRole[]): boolean => {
    if (!staffUser) return false;
    if (staffUser.role === 'SuperAdmin') return true;
    return roles.includes(staffUser.role);
  }, [staffUser]);

  const logout = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setStaffUser(null);
  }, []);

  const value = useMemo(() => ({
    staffUser,
    isStaff: Boolean(staffUser),
    isSuperAdmin: staffUser?.role === 'SuperAdmin',
    isLoading,
    hasPermission,
    hasAnyRole,
    logout,
    refreshStaffProfile,
  }), [staffUser, isLoading, hasPermission, hasAnyRole, logout, refreshStaffProfile]);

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
