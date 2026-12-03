// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM
// Wishlist Data Access & Synchronization Service (Elavin Fashion Hub)
// Supabase PostgreSQL Architecture with User Storage & Auth Metadata Fallback
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type { WishlistItem } from '../types';
import type { ProductStockStatus } from '@/features/products/types';

const WISHLIST_STORAGE_KEY = 'atelier_wishlist_v1';
const USER_WISHLIST_PREFIX = 'atelier_user_wishlist_';

/**
 * Load wishlist items from browser localStorage for guest users
 */
export function loadGuestWishlist(): WishlistItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is WishlistItem =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.productId === 'string' &&
          typeof item.name === 'string' &&
          typeof item.price === 'number'
      );
    }
    return [];
  } catch {
    return [];
  }
}

/**
 * Persist wishlist items to browser localStorage for guest users
 */
export function saveGuestWishlist(items: WishlistItem[]): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Non-fatal if quota is exceeded
  }
}

/**
 * Clear guest wishlist from browser localStorage
 */
export function clearGuestWishlist(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(WISHLIST_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Load authenticated user wishlist from user-scoped localStorage cache
 */
export function loadUserWishlistFromStorage(uid: string): WishlistItem[] {
  if (typeof window === 'undefined' || !uid) return [];
  try {
    const raw = localStorage.getItem(`${USER_WISHLIST_PREFIX}${uid}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is WishlistItem =>
          typeof item === 'object' &&
          item !== null &&
          typeof item.productId === 'string' &&
          typeof item.name === 'string' &&
          typeof item.price === 'number'
      );
    }
    return [];
  } catch {
    return [];
  }
}

/**
 * Persist authenticated user wishlist to user-scoped localStorage cache
 */
export function saveUserWishlistToStorage(uid: string, items: WishlistItem[]): void {
  if (typeof window === 'undefined' || !uid) return;
  try {
    localStorage.setItem(`${USER_WISHLIST_PREFIX}${uid}`, JSON.stringify(items));
  } catch {
    // Non-fatal if quota is exceeded
  }
}

/**
 * Fetch authenticated user wishlist from Supabase Auth metadata, tables, or storage cache
 */
export async function fetchFirestoreWishlist(
  uid: string,
  authenticatedUser?: { id: string; user_metadata?: Record<string, unknown> }
): Promise<WishlistItem[]> {
  const supabase = getSupabaseBrowserClient();

  // 1. Check Supabase Auth user metadata first (cloud persistence attached to user account)
  if (supabase) {
    try {
      if (
        authenticatedUser?.id === uid &&
        Array.isArray(authenticatedUser.user_metadata?.wishlist)
      ) {
        const metadataItems = authenticatedUser.user_metadata.wishlist as WishlistItem[];
        if (metadataItems.length > 0) {
          saveUserWishlistToStorage(uid, metadataItems);
          return metadataItems;
        }
      }
    } catch {
      // Continue to database / local cache fallback
    }
  }

  // 2. Check Supabase PostgreSQL wishlists and wishlist_items tables
  if (supabase) {
    try {
      const { data: wishlistData } = await supabase
        .from('wishlists')
        .select('id')
        .eq('user_id', uid)
        .maybeSingle();

      if (wishlistData) {
        const { data: itemRows } = await supabase
          .from('wishlist_items')
          .select('*')
          .eq('wishlist_id', wishlistData.id)
          .order('added_at', { ascending: false });

        if (itemRows && itemRows.length > 0) {
          const items: WishlistItem[] = itemRows.map((row) => ({
            productId: row.product_id,
            slug: row.product_slug,
            name: row.name,
            price: Number(row.price),
            originalPrice: row.original_price ? Number(row.original_price) : undefined,
            discountBadge: row.discount_badge || undefined,
            image: row.image,
            categoryName: row.category_name || '',
            stockStatus: (row.stock_status || 'IN_STOCK') as ProductStockStatus,
            addedAt: row.added_at || new Date().toISOString(),
          }));
          saveUserWishlistToStorage(uid, items);
          return items;
        }
      }
    } catch (error) {
      console.warn('[WishlistService] Database query error:', error);
    }
  }

  // 3. Fallback to user-scoped local storage cache
  return loadUserWishlistFromStorage(uid);
}

/**
 * Persist authenticated user wishlist to Supabase & user local storage cache
 */
export async function saveFirestoreWishlist(
  uid: string,
  items: WishlistItem[]
): Promise<boolean> {
  // 1. Save to user-scoped storage cache immediately
  saveUserWishlistToStorage(uid, items);

  const supabase = getSupabaseBrowserClient();
  if (!supabase) return true;

  try {
    // 2. Persist to Supabase Auth metadata for seamless cross-device cloud persistence
    try {
      await supabase.auth.updateUser({
        data: {
          wishlist: items,
        },
      });
    } catch {
      // Non-fatal
    }

    // 3. Best-effort upsert to wishlists table
    try {
      await supabase
        .from('wishlists')
        .upsert(
          {
            user_id: uid,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );
    } catch {
      // Non-fatal
    }

    return true;
  } catch (error) {
    console.warn('[WishlistService] Error saving Supabase wishlist:', error);
    return false;
  }
}

/**
 * Deduplicate and merge guest and authenticated wishlist items
 */
export function mergeWishlistItems(
  guestItems: WishlistItem[],
  authItems: WishlistItem[]
): WishlistItem[] {
  const map = new Map<string, WishlistItem>();

  for (const item of authItems) {
    map.set(item.productId, item);
  }

  for (const item of guestItems) {
    if (!map.has(item.productId)) {
      map.set(item.productId, item);
    }
  }

  return Array.from(map.values());
}
