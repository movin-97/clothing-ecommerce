'use client';

import React from 'react';
import { CartProvider } from '@/features/cart';
import { WishlistProvider } from '@/features/wishlist';

interface StorefrontProvidersProps {
  children: React.ReactNode;
}

/**
 * StorefrontProviders
 * Wraps all storefront routes with client-side reactive Cart & Wishlist state providers.
 */
export function StorefrontProviders({ children }: StorefrontProvidersProps) {
  return (
    <CartProvider>
      <WishlistProvider>{children}</WishlistProvider>
    </CartProvider>
  );
}
