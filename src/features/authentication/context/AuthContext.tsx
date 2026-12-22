'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM
// Authentication Context & Provider (Elavin Fashion Hub)
// Supabase Auth Integration with Session Persistence
// ==============================================================================

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo, useRef } from 'react';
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
  isAnonymous: boolean;
  login: typeof loginUser;
  register: typeof registerUser;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  applyProfileUpdate: (uid: string, update: Partial<CustomerUser>) => void;
  reloadUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [customerProfile, setCustomerProfile] = useState<CustomerUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const activeUserIdRef = useRef<string | null>(null);
  const userMetadataRef = useRef<Record<string, unknown> | null>(null);

  const fetchProfile = useCallback(async (uid: string) => {
    try {
      const profile = await getUserProfile(uid);
      if (activeUserIdRef.current === uid) setCustomerProfile(profile);
    } catch {
      if (activeUserIdRef.current === uid) setCustomerProfile(null);
    }
  }, []);

  const refreshProfile = useCallback(async () => {
    if (user?.id) {
      await fetchProfile(user.id);
    }
  }, [user, fetchProfile]);

  const applyProfileUpdate = useCallback((uid: string, update: Partial<CustomerUser>) => {
    if (!uid || user?.id !== uid) return;
    setCustomerProfile((current) =>
      current?.id === uid ? { ...current, ...update } : current
    );
  }, [user?.id]);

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

    let isMounted = true;
    let identityGeneration = 0;

    // INITIAL_SESSION is the single source of the initial session. Work is
    // deferred out of Supabase's auth callback to avoid callback deadlocks.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      queueMicrotask(() => {
        if (!isMounted) return;
        const currentUser = session?.user ? formatAuthUser(session.user) : null;

        if (!currentUser) {
          if (activeUserIdRef.current !== null || event === 'INITIAL_SESSION') {
            identityGeneration += 1;
            activeUserIdRef.current = null;
            userMetadataRef.current = null;
            setUser(null);
            setCustomerProfile(null);
          }
          setIsLoading(false);
          return;
        }

        const uid = currentUser.id;
        if (activeUserIdRef.current !== uid) {
          const generation = ++identityGeneration;
          activeUserIdRef.current = uid;
          userMetadataRef.current = currentUser.user_metadata ?? {};
          setUser(null);
          setCustomerProfile(null);
          setIsLoading(true);
          void (async () => {
            const isStaff = await checkIsCurrentUserStaff(uid);
            if (!isMounted || generation !== identityGeneration) return;
            if (isStaff) {
              activeUserIdRef.current = null;
              userMetadataRef.current = null;
              setUser(null);
              setCustomerProfile(null);
              setIsLoading(false);
              return;
            }
            setUser(currentUser);
            await fetchProfile(uid);
            if (isMounted && generation === identityGeneration) setIsLoading(false);
          })();
          return;
        }

        // Cart/wishlist persistence updates Auth metadata. They are synchronized
        // through user-scoped storage and must not replace the identity object or
        // trigger profile, staff, cart, and wishlist reads in every tab.
        if (event === 'USER_UPDATED') {
          const previous = userMetadataRef.current;
          const next = currentUser.user_metadata ?? {};
          const cartWishlistOnly =
            previous !== null &&
            Object.keys({ ...previous, ...next }).every((key) =>
              key === 'cart' || key === 'wishlist' || previous[key] === next[key]
            );
          userMetadataRef.current = next;
          if (!cartWishlistOnly) {
            setUser(currentUser);
            const displayName =
              (next.full_name as string | undefined) ||
              (next.name as string | undefined) ||
              currentUser.email?.split('@')[0] || '';
            setCustomerProfile((profile) =>
              profile?.id === uid ? { ...profile, displayName } : profile
            );
          }
        }
      });
    });

    return () => {
      isMounted = false;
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
      isAnonymous: Boolean(user?.is_anonymous),
      login: loginUser,
      register: registerUser,
      logout: handleLogout,
      refreshProfile,
      applyProfileUpdate,
      reloadUser,
    }),
    [user, customerProfile, isLoading, handleLogout, refreshProfile, applyProfileUpdate, reloadUser]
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
