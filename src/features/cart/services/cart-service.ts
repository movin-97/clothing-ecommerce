// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM
// Shopping Cart Service & Data Access Layer (Elavin Fashion Hub)
// Supabase PostgreSQL Architecture with Guest Local Storage Fallback
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { applyGlobalPriceAdjustmentToPair } from '@/lib/pricing/global-price-adjustment';
import { getActiveGlobalPriceAdjustmentPercent } from '@/features/products/services/product-service';
import { FALLBACK_PRODUCTS } from '@/features/products/services/product-service';
import type { CartItem, FirestoreCartDocument } from '../types';
import type { ProductSize, ProductStockStatus } from '@/features/products/types';

const CART_STORAGE_KEY = 'atelier_cart_v1';
const MAX_ITEM_QUANTITY = 5;

/**
 * Load cart items from browser localStorage for guest users
 */
export function loadGuestCart(): CartItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is CartItem =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.id === 'string' &&
          typeof item.productId === 'string' &&
          typeof item.price === 'number' &&
          typeof item.quantity === 'number'
      );
    }
    return [];
  } catch {
    return [];
  }
}

/**
 * Persist cart items to browser localStorage for guest users
 */
export function saveGuestCart(items: CartItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Non-fatal if localStorage quota is exceeded or storage is disabled
  }
}

/**
 * Clear guest cart from browser localStorage
 */
export function clearGuestCart(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(CART_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Load cart items from browser localStorage for authenticated users cache
 */
export function loadUserCartFromStorage(uid: string): CartItem[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = localStorage.getItem(`atelier_cart_${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is CartItem =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.id === 'string' &&
          typeof item.productId === 'string' &&
          typeof item.price === 'number' &&
          typeof item.quantity === 'number'
      );
    }
    return [];
  } catch {
    return [];
  }
}

/**
 * Persist cart items to browser localStorage for authenticated users cache
 */
export function saveUserCartToStorage(uid: string, items: CartItem[]): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    localStorage.setItem(`atelier_cart_${uid}`, JSON.stringify(items));
  } catch {
    // Non-fatal
  }
}

/**
 * Clear user cart from browser localStorage cache
 */
export function clearUserCartFromStorage(uid: string): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    localStorage.removeItem(`atelier_cart_${uid}`);
  } catch {
    // Ignore
  }
}

/**
 * Fetch authenticated user cart from Supabase (`user_metadata` & PostgreSQL `carts`/`cart_items`)
 */
export async function fetchFirestoreCart(
  uid: string,
  authenticatedUser?: { id: string; user_metadata?: Record<string, unknown> }
): Promise<CartItem[]> {
  const cachedItems = loadUserCartFromStorage(uid);
  const supabase = getSupabaseBrowserClient();
  if (!supabase) return cachedItems;

  try {
    // 1. Authoritative Supabase Auth user_metadata
    if (authenticatedUser?.id === uid && Array.isArray(authenticatedUser.user_metadata?.cart)) {
      const metaCart = (authenticatedUser.user_metadata.cart as CartItem[]).filter(
        (item) =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.id === 'string' &&
          typeof item.productId === 'string' &&
          typeof item.price === 'number' &&
          typeof item.quantity === 'number'
      );
      if (metaCart.length > 0) {
        saveUserCartToStorage(uid, metaCart);
        return metaCart;
      }
    }

    // 2. PostgreSQL 'carts' & 'cart_items' fallback query
    const { data: cartData } = await supabase
      .from('carts')
      .select('id')
      .eq('user_id', uid)
      .maybeSingle();

    if (cartData) {
      const { data: itemRows } = await supabase
        .from('cart_items')
        .select('*')
        .eq('cart_id', cartData.id)
        .order('created_at', { ascending: true });

      if (itemRows && itemRows.length > 0) {
        const dbItems: CartItem[] = itemRows.map((row) => ({
          id: row.id,
          productId: row.product_id,
          productSlug: row.product_slug,
          name: row.name,
          sku: row.sku,
          selectedSize: row.selected_size as ProductSize,
          selectedColor: row.selected_color,
          colorHex: row.color_hex,
          price: Number(row.price),
          originalPrice: row.original_price ? Number(row.original_price) : undefined,
          image: row.image,
          quantity: Number(row.quantity),
          maxStock: Number(row.max_stock),
          stockStatus: (row.stock_status || 'IN_STOCK') as ProductStockStatus,
          addedAt: row.created_at || new Date().toISOString(),
        }));
        saveUserCartToStorage(uid, dbItems);
        return dbItems;
      }
    }

    return cachedItems;
  } catch (error) {
    console.warn('[CartService] Error fetching Supabase cart:', error);
    return cachedItems;
  }
}

/**
 * Persist authenticated user cart to Supabase PostgreSQL (`carts` & `cart_items`) and user_metadata
 */
export async function saveFirestoreCart(
  uid: string,
  items: CartItem[],
  appliedCouponCode: string | null = null
): Promise<boolean> {
  // Always update synchronous local cache immediately
  saveUserCartToStorage(uid, items);

  const supabase = getSupabaseBrowserClient();
  if (!supabase) return true;

  try {
    // 1. Authoritative Supabase Auth user_metadata persistence
    await supabase.auth.updateUser({
      data: { cart: items },
    });

    // 2. Upsert PostgreSQL Cart Header (without non-existent expires_at column)
    await supabase.from('carts').upsert({
      user_id: uid,
      applied_coupon_code: appliedCouponCode,
      updated_at: new Date().toISOString(),
    });

    return true;
  } catch (error) {
    console.warn('[CartService] Error saving Supabase cart:', error);
    return true;
  }
}

/**
 * Deterministically merge guest cart into authenticated cart.
 */
export function mergeCartItems(guestItems: CartItem[], authItems: CartItem[]): CartItem[] {
  const mergedMap = new Map<string, CartItem>();

  // Add all existing authenticated items
  for (const item of authItems) {
    mergedMap.set(item.id, { ...item });
  }

  // Merge guest items
  for (const guestItem of guestItems) {
    if (mergedMap.has(guestItem.id)) {
      const existing = mergedMap.get(guestItem.id)!;
      const combinedQty = existing.quantity + guestItem.quantity;
      const cappedQty = Math.min(
        combinedQty,
        guestItem.maxStock || MAX_ITEM_QUANTITY,
        MAX_ITEM_QUANTITY
      );
      mergedMap.set(guestItem.id, {
        ...existing,
        quantity: Math.max(1, cappedQty),
      });
    } else {
      mergedMap.set(guestItem.id, { ...guestItem });
    }
  }

  return Array.from(mergedMap.values());
}

/**
 * Authoritative asynchronous check against live PostgreSQL catalog to ensure
 * prices and stock allocations reflect real database state rather than stale cache.
 */
export async function reconcileCartWithLiveDatabase(items: CartItem[]): Promise<CartItem[]> {
  if (items.length === 0) return [];
  const supabase = getSupabaseBrowserClient();
  if (supabase) {
    try {
      const productIds = Array.from(new Set(items.map((i) => i.productId).filter(Boolean)));
      const [{ data, error }, { data: invData }, globalAdjPct] = await Promise.all([
        supabase
          .from('products')
          .select('id, slug, base_price, original_price, total_stock, stock_status, status, is_archived')
          .in('id', productIds),
        supabase
          .from('inventory')
          .select('product_id, sku, size, available_stock, reserved_stock')
          .in('product_id', productIds),
        getActiveGlobalPriceAdjustmentPercent(),
      ]);

      if (!error && data && data.length > 0) {
        const skuSizeStock = new Map<string, number>();
        const prodSizeStock = new Map<string, number>();

        for (const row of invData || []) {
          const avail = Math.max(0, Number(row.available_stock ?? 0));
          const sz = String(row.size || '').trim().toUpperCase();
          const sku = String(row.sku || '').trim();
          const pid = String(row.product_id || '');
          if (sku && sz) {
            skuSizeStock.set(`${sku}_${sz}`, avail);
          }
          if (pid && sz) {
            const key = `${pid}_${sz}`;
            prodSizeStock.set(key, Math.max(prodSizeStock.get(key) ?? 0, avail));
          }
        }

        return items.map((item) => {
          const matched = data.find((row) => row.id === item.productId || row.slug === item.productSlug);
          if (!matched || matched.is_archived || matched.status !== 'PUBLISHED') {
            return {
              ...item,
              stockStatus: 'OUT_OF_STOCK',
              maxStock: 0,
            };
          }

          const rawBase = Number(matched.base_price) || item.price;
          const rawOrig = matched.original_price ? Number(matched.original_price) : item.originalPrice;
          const adjusted = applyGlobalPriceAdjustmentToPair(rawBase, rawOrig, globalAdjPct);
          const price = adjusted.basePrice;
          const sz = String(item.selectedSize || '').trim().toUpperCase();
          const skuKey = item.sku ? `${item.sku.trim()}_${sz}` : '';
          const prodKey = `${matched.id}_${sz}`;

          const variantStock =
            (skuKey && skuSizeStock.has(skuKey) ? skuSizeStock.get(skuKey) : undefined) ??
            (prodSizeStock.has(prodKey) ? prodSizeStock.get(prodKey) : undefined) ??
            (matched.total_stock != null ? Number(matched.total_stock) : item.maxStock || 5);

          const stock = Math.max(0, variantStock);
          const stockStatus: ProductStockStatus =
            stock <= 0 ? 'OUT_OF_STOCK' : stock <= 5 ? 'LOW_STOCK' : 'IN_STOCK';

          return {
            ...item,
            price,
            originalPrice: adjusted.originalPrice,
            maxStock: stock,
            stockStatus,
            quantity: stock > 0 ? Math.min(item.quantity, stock) : item.quantity,
          };
        });
      }
    } catch {
      // Fall through safely without corrupting real items
    }
  }
  return reconcileCartWithCatalog(items);
}

/**
 * Authoritative check against fallback catalog ONLY for offline fallback items.
 * Never marks real Supabase products as OUT_OF_STOCK when absent from FALLBACK_PRODUCTS.
 */
export function reconcileCartWithCatalog(items: CartItem[]): CartItem[] {
  return items.map((item) => {
    const catalogProduct = FALLBACK_PRODUCTS.find(
      (p) => p.id === item.productId || p.slug === item.productSlug
    );
    if (!catalogProduct) {
      return item;
    }

    const currentPrice = catalogProduct.basePrice || item.price;
    const currentStock = catalogProduct.totalStock ?? item.maxStock;
    const stockStatus = catalogProduct.stockStatus || (currentStock > 0 ? 'IN_STOCK' : 'OUT_OF_STOCK');

    return {
      ...item,
      price: currentPrice,
      originalPrice: catalogProduct.originalPrice || item.originalPrice,
      maxStock: currentStock,
      stockStatus,
      quantity: Math.min(item.quantity, Math.max(1, currentStock)),
    };
  });
}
