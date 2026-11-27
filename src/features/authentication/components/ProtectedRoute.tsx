'use client';

import React, { useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { useAuth } from '../context/AuthContext';
import { Skeleton, SkeletonText } from '@/components/shared';

export interface ProtectedRouteProps {
  children: React.ReactNode;
}

/**
 * Validates that a return URL is a safe internal relative path.
 * Prevents open-redirect attacks.
 */
export function getSafeReturnUrl(url: string | null | undefined, defaultUrl = '/account'): string {
  if (!url) return defaultUrl;
  if (url.startsWith('/') && !url.startsWith('//') && !url.includes('\\')) {
    return url;
  }
  return defaultUrl;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !user) {
      const returnUrl = encodeURIComponent(pathname);
      router.replace(`/login?returnUrl=${returnUrl}`);
    }
  }, [user, isLoading, router, pathname]);

  if (isLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 space-y-8" aria-busy="true">
        <div className="space-y-3">
          <Skeleton className="h-6 w-36" />
          <SkeletonText lines={2} lastLineWidth="50%" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return <>{children}</>;
};
