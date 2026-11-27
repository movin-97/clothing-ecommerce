'use client';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  type ReactNode,
} from 'react';
import { useAuth } from '@/features/authentication';
import { toast } from '@/components/shared';
import type { WishlistItem, WishlistProductInput } from '../types';
import {
  loadGuestWishlist,
  saveGuestWishlist,
  clearGuestWishlist,
  fetchFirestoreWishlist,
  saveFirestoreWishlist,
  mergeWishlistItems,
} from '../services/wishlist-service';

interface WishlistContextValue {
  items: WishlistItem[];
  itemCount: number;
  isLoading: boolean;
  isInWishlist: (productId: string) => boolean;
  toggleWishlist: (product: WishlistProductInput) => boolean;
  addToWishlist: (product: WishlistProductInput) => void;
  removeFromWishlist: (productId: string) => void;
  clearWishlist: () => void;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { user, isLoading: isAuthLoading } = useAuth();

  const [items, setItems] = useState<WishlistItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasInitialized, setHasInitialized] = useState(false);

  // 1. Initial Load: Read guest wishlist from localStorage
  useEffect(() => {
    let isMounted = true;
    queueMicrotask(() => {
      if (!isMounted || typeof window === 'undefined') return;
      const initialGuestItems = loadGuestWishlist();
      setItems(initialGuestItems);
      setIsLoading(false);
      setHasInitialized(true);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // 2. Authentication Synchronization
  useEffect(() => {
    if (!hasInitialized || isAuthLoading) return;

    let isMounted = true;

    async function syncAuthWishlist() {
      if (!user) {
        if (isMounted) {
          setItems(loadGuestWishlist());
        }
        return;
      }

      try {
        const firestoreItems = await fetchFirestoreWishlist(user.uid);
        const guestItems = loadGuestWishlist();

        if (guestItems.length > 0) {
          const merged = mergeWishlistItems(guestItems, firestoreItems);
          if (isMounted) {
            setItems(merged);
            await saveFirestoreWishlist(user.uid, merged);
            clearGuestWishlist();
          }
        } else {
          if (isMounted) {
            setItems(firestoreItems);
          }
        }
      } catch (err) {
        console.warn('[WishlistContext] Failed to sync auth wishlist:', err);
      }
    }

    syncAuthWishlist();

    return () => {
      isMounted = false;
    };
  }, [user, isAuthLoading, hasInitialized]);

  // 3. Helper to persist
  const persistItems = useCallback(
    (newItems: WishlistItem[]) => {
      setItems(newItems);
      if (user) {
        saveFirestoreWishlist(user.uid, newItems);
      } else {
        saveGuestWishlist(newItems);
      }
    },
    [user]
  );

  const isInWishlist = useCallback(
    (productId: string) => {
      return items.some((item) => item.productId === productId);
    },
    [items]
  );

  const addToWishlist = useCallback(
    (product: WishlistProductInput) => {
      const productId = product.id || product.productId || '';
      if (!productId || isInWishlist(productId)) return;

      const slug = product.slug || productId;
      const price = product.basePrice || product.price || 0;
      const image =
        (product.images && product.images[0]) ||
        product.primaryImage ||
        product.image ||
        'https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=1000&auto=format&fit=crop';
      const categoryName = product.categoryName || product.category || 'Elavin Collection';

      const newItem: WishlistItem = {
        productId,
        slug,
        name: product.name,
        price,
        originalPrice: product.originalPrice,
        discountBadge: product.discountBadge,
        image,
        categoryName,
        stockStatus: product.stockStatus || 'IN_STOCK',
        addedAt: new Date().toISOString(),
      };

      const updated = [newItem, ...items];
      persistItems(updated);

      toast.success('Saved to Wishlist', {
        description: `${product.name} added to your private client wishlist.`,
      });
    },
    [items, isInWishlist, persistItems]
  );

  const removeFromWishlist = useCallback(
    (productId: string) => {
      const itemToRemove = items.find((item) => item.productId === productId);
      const filtered = items.filter((item) => item.productId !== productId);
      persistItems(filtered);

      if (itemToRemove) {
        toast.info('Removed from Wishlist', {
          description: `${itemToRemove.name} removed from your wishlist.`,
        });
      }
    },
    [items, persistItems]
  );

  const toggleWishlist = useCallback(
    (product: WishlistProductInput): boolean => {
      const productId = product.id || product.productId || '';
      if (!productId) return false;
      const currentlySaved = isInWishlist(productId);

      if (currentlySaved) {
        removeFromWishlist(productId);
        return false;
      } else {
        addToWishlist(product);
        return true;
      }
    },
    [isInWishlist, addToWishlist, removeFromWishlist]
  );

  const clearWishlist = useCallback(() => {
    persistItems([]);
  }, [persistItems]);

  const value = useMemo(
    () => ({
      items,
      itemCount: items.length,
      isLoading,
      isInWishlist,
      toggleWishlist,
      addToWishlist,
      removeFromWishlist,
      clearWishlist,
    }),
    [
      items,
      isLoading,
      isInWishlist,
      toggleWishlist,
      addToWishlist,
      removeFromWishlist,
      clearWishlist,
    ]
  );

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist(): WishlistContextValue {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return context;
}
