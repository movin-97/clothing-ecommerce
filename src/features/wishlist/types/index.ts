// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM
// Customer Wishlist Domain Types
// ==============================================================================

import type { ProductStockStatus } from '@/features/products/types';

export interface WishlistItem {
  productId: string;
  slug: string;
  name: string;
  price: number;
  originalPrice?: number;
  discountBadge?: string;
  image: string;
  categoryName: string;
  stockStatus: ProductStockStatus;
  addedAt: string;
}

export type WishlistProductInput = {
  id?: string;
  productId?: string;
  slug?: string;
  name: string;
  basePrice?: number;
  price?: number;
  originalPrice?: number;
  discountBadge?: string;
  images?: string[];
  image?: string;
  primaryImage?: string;
  categoryName?: string;
  category?: string;
  stockStatus?: ProductStockStatus;
};
