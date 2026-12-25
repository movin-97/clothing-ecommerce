'use client';

import React, { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CartProvider } from '@/features/cart';
import { WishlistProvider } from '@/features/wishlist';
import { GlobalProgressBar } from './GlobalProgressBar';
import { GlobalFloatingActions } from './GlobalFloatingActions';

interface StorefrontProvidersProps {
  children: React.ReactNode;
}

/**
 * Obsolete client cache key prefixes from older storefront builds.
 * Auth sessions, cart contents, wishlist, saved addresses, and UI preferences
 * are NEVER touched.
 */
const OBSOLETE_CACHE_KEY_PREFIXES = [
  'efh_catalog_cache',
  'efh_product_cache',
  'efh_banner_cache',
  'atelier_catalog_cache',
  'atelier_product_cache',
  'REACT_QUERY_OFFLINE_CACHE',
];

function BFCacheRefreshBridge({ queryClient }: { queryClient: QueryClient }) {
  const router = useRouter();

  useEffect(() => {
    // One-time cleanup of obsolete dynamic catalog snapshot keys only
    try {
      for (const key of Object.keys(window.localStorage)) {
        if (OBSOLETE_CACHE_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))) {
          window.localStorage.removeItem(key);
        }
      }
      for (const key of Object.keys(window.sessionStorage)) {
        if (OBSOLETE_CACHE_KEY_PREFIXES.some((prefix) => key.startsWith(prefix))) {
          window.sessionStorage.removeItem(key);
        }
      }
    } catch {
      // Storage unavailable (private mode / strict policies)
    }

    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        void queryClient.invalidateQueries();
        router.refresh();
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void queryClient.invalidateQueries();
      }
    };

    window.addEventListener('pageshow', handlePageShow);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pageshow', handlePageShow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [queryClient, router]);

  return null;
}

/**
 * StorefrontProviders
 * Wraps all storefront routes with client-side reactive Cart & Wishlist state providers.
 */
export function StorefrontProviders({ children }: StorefrontProvidersProps) {
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 0,
            gcTime: 5 * 60_000,
            refetchOnMount: 'always',
            refetchOnWindowFocus: true,
            refetchOnReconnect: true,
            retry: 1,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      <BFCacheRefreshBridge queryClient={queryClient} />
      <CartProvider>
        <WishlistProvider>
          <GlobalProgressBar />
          {children}
          <GlobalFloatingActions />
        </WishlistProvider>
      </CartProvider>
    </QueryClientProvider>
  );
}
