'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM
// Authentication Context & Provider (Elavin Fashion Hub)
// Supabase Auth Integration with Session Persistence
// ==============================================================================

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  getUserProfile,
  loginUser,
  registerUser,
  logoutUser,
  formatAuthUser,
  checkIsCurrentUserStaff,
  type AuthUser,
} from '../services/auth-service';
import type { CustomerUser } from '@/types';

interface AuthContextValue {
  user: AuthUser | null;
  customerProfile: CustomerUser | null;
  isLoading: boolean;
  isEmailVerified: boolean;
  login: typeof loginUser;
  register: typeof registerUser;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  reloadUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const fetchProfile = useCallback(async (uid: string) => {
    try {
      const profile = await getUserProfile(uid);
      setCustomerProfile(profile);
    } catch {
      setCustomerProfile(null);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user?.id) {
      await fetchProfile(user.id);
    }
  }, [user, fetchProfile]);

  const reloadUser = useCallback(async () => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    try {
      const { data: { user: freshUser } } = await supabase.auth.getUser();
      if (freshUser) {
        const formatted = formatAuthUser(freshUser);
        setUser(formatted);
      }
    } catch {
      // Non-fatal
    }
  }, []);

  useEffect(() => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      queueMicrotask(() => setIsLoading(false));
      return;
    }

    // 1. Initial Session Check (strictly ignore staff identities on storefront)
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      const currentUser = session?.user ? formatAuthUser(session.user) : null;
      if (currentUser?.id) {
        const isStaff = await checkIsCurrentUserStaff();
        if (isStaff) {
          setUser(null);
          setCustomerProfile(null);
          setIsLoading(false);
          return;
        }
        setUser(currentUser);
        await fetchProfile(currentUser.id);
      } else {
        setUser(null);
        setCustomerProfile(null);
      }
      setIsLoading(false);
    });

    // 2. Real-time Auth State Change Listener
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        const currentUser = session?.user ? formatAuthUser(session.user) : null;

        if (currentUser?.id) {
          const isStaff = await checkIsCurrentUserStaff();
          if (isStaff) {
            setUser(null);
            setCustomerProfile(null);
            setIsLoading(false);
            return;
          }
          setUser(currentUser);
          await fetchProfile(currentUser.id);
        } else {
          setUser(null);
          setCustomerProfile(null);
        }

        setIsLoading(false);
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, [fetchProfile]);

  const handleLogout = useCallback(async () => {
    await logoutUser();
    setUser(null);
    setCustomerProfile(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      customerProfile,
      isLoading,
      isEmailVerified: Boolean(user?.email_confirmed_at),
      login: loginUser,
      register: registerUser,
      logout: handleLogout,
      refreshProfile,
      reloadUser,
    }),
    [user, customerProfile, isLoading, handleLogout, refreshProfile, reloadUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
