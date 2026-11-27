'use client';

import React from 'react';
import { CartProvider } from '@/features/cart';
import { WishlistProvider } from '@/features/wishlist';
import { CartDrawer } from '@/features/cart/components/CartDrawer';

interface StorefrontProvidersProps {
  children: React.ReactNode;
}

/**
 * StorefrontProviders
 * Wraps all storefront routes with client-side reactive Cart & Wishlist state providers.
 * Mounts the luxury CartDrawer at root level for global slide-over access.
 */
export function StorefrontProviders({ children }: StorefrontProvidersProps) {
  return (
    <CartProvider>
      <WishlistProvider>
        {children}
        <CartDrawer />
      </WishlistProvider>
    </CartProvider>
  );
}
