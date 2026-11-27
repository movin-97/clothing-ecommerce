// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM
// Shopping Cart Feature Domain Types
// ==============================================================================

import type { ProductId, SKU } from '@/types';
import type { ProductSize, ProductStockStatus } from '@/features/products/types';

export interface CartItem {
  /** Unique composite identifier: `${productId}_${selectedSize}` */
  id: string;
  productId: ProductId | string;
  productSlug: string;
  name: string;
  sku: SKU | string;
  selectedSize: ProductSize;
  selectedColor: string;
  colorHex: string;
  price: number;
  originalPrice?: number;
  gstRate?: number;
  image: string;
  quantity: number;
  maxStock: number;
  stockStatus: ProductStockStatus;
  addedAt: string;
}

export interface CartSummary {
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  estimatedTax: number;
  estimatedTotal: number;
  appliedCouponCode: string | null;
  discountAmount: number;
}

export interface FirestoreCartDocument {
  id: string;
  customerId: string | null;
  brandId: string;
  items: CartItem[];
  appliedCouponCode: string | null;
  updatedAt: unknown;
  expiresAt?: unknown;
}

export type AddToCartPayload = {
  productId: ProductId | string;
  productSlug: string;
  name: string;
  selectedSize: ProductSize;
  price: number;
  image: string;
  sku?: SKU | string;
  selectedColor?: string;
  colorHex?: string;
  originalPrice?: number;
  gstRate?: number;
  quantity?: number;
  maxStock?: number;
  stockStatus?: ProductStockStatus;
};
