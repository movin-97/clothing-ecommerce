'use client';

import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CartProvider } from '@/features/cart';
import { WishlistProvider } from '@/features/wishlist';
import { GlobalProgressBar } from './GlobalProgressBar';
import { GlobalFloatingActions } from './GlobalFloatingActions';

interface StorefrontProvidersProps {
  children: React.ReactNode;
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
            staleTime: 60_000,
            gcTime: 15 * 60_000,
            refetchOnWindowFocus: true,
            retry: 1,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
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
