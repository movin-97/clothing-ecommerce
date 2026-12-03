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
  loadUserWishlistFromStorage,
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
  const userId = user?.uid ?? null;
  const authenticatedUserRef = React.useRef<typeof user>(user);
  useEffect(() => {
    authenticatedUserRef.current = user;
  }, [user]);

  const [items, setItems] = useState<WishlistItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [hasInitialized, setHasInitialized] = useState(false);
  const [itemsOwnerId, setItemsOwnerId] = useState<string | null>(null);
  const currentItems = React.useMemo(
    () => (itemsOwnerId === userId ? items : []),
    [items, itemsOwnerId, userId]
  );

  // 1. Initial Load: Read guest wishlist from localStorage
  useEffect(() => {
    let isMounted = true;
    queueMicrotask(() => {
      if (!isMounted || typeof window === 'undefined') return;
      const initialGuestItems = loadGuestWishlist();
      setItems(initialGuestItems);
      setItemsOwnerId(null);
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
      if (!userId) {
        if (isMounted) {
          setItems(loadGuestWishlist());
          setItemsOwnerId(null);
        }
        return;
      }

      try {
        const firestoreItems = await fetchFirestoreWishlist(userId, authenticatedUserRef.current ?? undefined);
        const guestItems = loadGuestWishlist();

        if (guestItems.length > 0) {
          const merged = mergeWishlistItems(guestItems, firestoreItems);
          if (isMounted) {
            setItems(merged);
            setItemsOwnerId(userId);
            await saveFirestoreWishlist(userId, merged);
            clearGuestWishlist();
          }
        } else {
          if (isMounted) {
            setItems(firestoreItems);
            setItemsOwnerId(userId);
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
  }, [userId, isAuthLoading, hasInitialized]);

  // Keep other tabs in sync through user-scoped local storage without triggering
  // another Auth USER_UPDATED-driven remote fetch.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (event: StorageEvent) => {
      const expectedKey = userId ? `atelier_user_wishlist_${userId}` : 'atelier_wishlist_v1';
      if (event.key !== expectedKey) return;
      setItems(userId ? loadUserWishlistFromStorage(userId) : loadGuestWishlist());
      setItemsOwnerId(userId);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [userId]);

  // 3. Helper to persist
  const persistItems = useCallback(
    (newItems: WishlistItem[]) => {
      setItems(newItems);
      if (userId) {
        saveFirestoreWishlist(userId, newItems);
      } else {
        saveGuestWishlist(newItems);
      }
    },
    [userId]
  );

  const isInWishlist = useCallback(
    (productId: string) => {
      return currentItems.some((item) => item.productId === productId);
    },
    [currentItems]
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

      const updated = [newItem, ...currentItems];
      persistItems(updated);

      toast.success('Saved to Wishlist', {
        description: `${product.name} added to your private client wishlist.`,
      });
    },
    [currentItems, isInWishlist, persistItems]
  );

  const removeFromWishlist = useCallback(
    (productId: string) => {
      const itemToRemove = currentItems.find((item) => item.productId === productId);
      const filtered = currentItems.filter((item) => item.productId !== productId);
      persistItems(filtered);

      if (itemToRemove) {
        toast.info('Removed from Wishlist', {
          description: `${itemToRemove.name} removed from your wishlist.`,
        });
      }
    },
    [currentItems, persistItems]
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
      items: currentItems,
      itemCount: currentItems.length,
      isLoading,
      isInWishlist,
      toggleWishlist,
      addToWishlist,
      removeFromWishlist,
      clearWishlist,
    }),
    [
      currentItems,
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
