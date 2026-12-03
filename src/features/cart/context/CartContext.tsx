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
import type { CartItem, AddToCartPayload, CartSummary } from '../types';
import {
  loadGuestCart,
  loadUserCartFromStorage,
  saveGuestCart,
  clearGuestCart,
  fetchFirestoreCart,
  saveFirestoreCart,
  mergeCartItems,
  reconcileCartWithCatalog,
  reconcileCartWithLiveDatabase,
} from '../services/cart-service';
import { useRealtimeSync } from '@/hooks/useRealtimeSync';
import { validateCoupon } from '@/features/checkout/services/coupon-service';

export interface AppliedCouponInfo {
  code: string;
  discountAmount: number;
  description?: string;
}

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotal: number;
  summary: CartSummary;
  appliedCoupon: AppliedCouponInfo | null;
  applyCoupon: (code: string) => Promise<{ success: boolean; message: string }>;
  removeCoupon: () => void;
  isLoading: boolean;
  isSyncing: boolean;
  isCartOpen: boolean;
  openCart: () => void;
  closeCart: () => void;
  toggleCart: () => void;
  addItem: (payload: AddToCartPayload, options?: { openDrawer?: boolean }) => void;
  updateQuantity: (id: string, newQuantity: number) => void;
  removeItem: (id: string) => void;
  clearCart: () => void;
  clearPurchasedItems: (purchasedIds: string[]) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user, isLoading: isAuthLoading } = useAuth();
  const userId = user?.uid ?? null;
  const authenticatedUserRef = React.useRef<typeof user>(user);
  useEffect(() => {
    authenticatedUserRef.current = user;
  }, [user]);

  const [items, setItems] = useState<CartItem[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCouponInfo | null>(null);
  const [appliedCouponOwnerId, setAppliedCouponOwnerId] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [hasInitialized, setHasInitialized] = useState(false);
  const [itemsOwnerId, setItemsOwnerId] = useState<string | null>(null);
  const currentItems = useMemo(
    () => (itemsOwnerId === userId ? items : []),
    [items, itemsOwnerId, userId]
  );
  const currentAppliedCoupon = appliedCouponOwnerId === userId ? appliedCoupon : null;

  // 1. Initial Load: Read guest cart from localStorage
  useEffect(() => {
    let isMounted = true;
    queueMicrotask(() => {
      if (!isMounted || typeof window === 'undefined') return;
      const initialGuestItems = loadGuestCart();
      const reconciled = reconcileCartWithCatalog(initialGuestItems);
      setItems(reconciled);
      setItemsOwnerId(null);
      setHasInitialized(true);

      // Asynchronously reconcile against live PostgreSQL database
      if (initialGuestItems.length > 0) {
        reconcileCartWithLiveDatabase(initialGuestItems).then((live) => {
          if (isMounted && live.length > 0) {
            setItems(live);
          }
        });
      }
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // 2. Authentication Synchronization
  useEffect(() => {
    if (!hasInitialized || isAuthLoading) return;

    let isMounted = true;

    async function syncAuthCart() {
      if (!userId) {
        if (isMounted) {
          setAppliedCoupon(null);
          setAppliedCouponOwnerId(null);
          setItems(reconcileCartWithCatalog(loadGuestCart()));
          setItemsOwnerId(null);
          setIsLoading(false);
        }
        return;
      }

      setIsSyncing(true);
      setAppliedCoupon(null);
      setAppliedCouponOwnerId(userId);
      try {
        const firestoreItems = await fetchFirestoreCart(userId, authenticatedUserRef.current ?? undefined);
        const guestItems = loadGuestCart();

        if (guestItems.length > 0) {
          // Merge guest cart with Firestore cart
          const merged = mergeCartItems(guestItems, firestoreItems);
          const reconciled = reconcileCartWithCatalog(merged);
          if (isMounted) {
            setItems(reconciled);
            setItemsOwnerId(userId);
            // Save merged cart to Firestore and clear guest storage
            await saveFirestoreCart(userId, reconciled);
            clearGuestCart();
          }
        } else {
          // Use authenticated user's remote cart
          const reconciled = reconcileCartWithCatalog(firestoreItems);
          if (isMounted) {
            setItems(reconciled);
            setItemsOwnerId(userId);
          }
        }
      } catch (err) {
        console.warn('[CartContext] Failed to sync auth cart:', err);
      } finally {
        if (isMounted) {
          setIsSyncing(false);
          setIsLoading(false);
        }
      }
    }

    syncAuthCart();

    return () => {
      isMounted = false;
    };
  }, [userId, isAuthLoading, hasInitialized]);

  // Mirror user-scoped local storage changes from other tabs without causing an
  // Auth USER_UPDATED event to reload profile, cart, and wishlist data.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onStorage = (event: StorageEvent) => {
      const expectedKey = userId ? `atelier_cart_${userId}` : 'atelier_cart_v1';
      if (event.key !== expectedKey) return;
      const nextItems = userId ? loadUserCartFromStorage(userId) : loadGuestCart();
      setItems(reconcileCartWithCatalog(nextItems));
      setItemsOwnerId(userId);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [userId]);

  // 3. Save changes whenever items change
  const persistItems = useCallback(
    (newItems: CartItem[]) => {
      setItems(newItems);
      if (userId) {
        saveFirestoreCart(userId, newItems);
      } else {
        saveGuestCart(newItems);
      }
    },
    [userId]
  );

  // 4. Cart actions
  const openCart = useCallback(() => setIsCartOpen(true), []);
  const closeCart = useCallback(() => setIsCartOpen(false), []);
  const toggleCart = useCallback(() => setIsCartOpen((prev) => !prev), []);

  const addItem = useCallback(
    (payload: AddToCartPayload, options: { openDrawer?: boolean } = { openDrawer: false }) => {
      const quantityToAdd = payload.quantity || 1;
      const itemId = `${payload.productId}_${payload.selectedSize}${payload.selectedColor ? `_${payload.selectedColor}` : ''}`;
      const existingItem = currentItems.find((item) => item.id === itemId);
      const isExisting = Boolean(existingItem);
      const finalQty = existingItem
        ? Math.min(existingItem.quantity + quantityToAdd, existingItem.maxStock || 5, 5)
        : Math.min(quantityToAdd, payload.maxStock || 5, 5);

      setItems((prevItems) => {
        const existingIndex = prevItems.findIndex((item) => item.id === itemId);
        let updatedItems: CartItem[];

        if (existingIndex > -1) {
          const existing = prevItems[existingIndex];
          const newQty = Math.min(
            existing.quantity + quantityToAdd,
            existing.maxStock || 5,
            5
          );

          updatedItems = [...prevItems];
          updatedItems[existingIndex] = {
            ...existing,
            quantity: newQty,
          };
        } else {
          const newItem: CartItem = {
            id: itemId,
            productId: payload.productId,
            productSlug: payload.productSlug,
            name: payload.name,
            sku: payload.sku || `SKU-${payload.productId.toString().slice(0, 6).toUpperCase()}-${payload.selectedSize}`,
            selectedSize: payload.selectedSize,
            selectedColor: payload.selectedColor || 'Classic Hue',
            colorHex: payload.colorHex || '#141413',
            price: payload.price,
            originalPrice: payload.originalPrice,
            gstRate: payload.gstRate,
            image: payload.image,
            quantity: Math.min(quantityToAdd, payload.maxStock || 5, 5),
            maxStock: payload.maxStock || 10,
            stockStatus: payload.stockStatus || 'IN_STOCK',
            addedAt: new Date().toISOString(),
          };

          updatedItems = [newItem, ...prevItems];
        }

        if (userId) {
          saveFirestoreCart(userId, updatedItems);
        } else {
          saveGuestCart(updatedItems);
        }

        return updatedItems;
      });

      // Dispatch notification exactly once OUTSIDE the state updater
      if (isExisting) {
        toast.success('Updated in Bag', {
          description: `${payload.name} (Size ${payload.selectedSize}) quantity increased to ${finalQty}.`,
        });
      } else {
        toast.success('Added to Bag', {
          description: `${payload.name} (Size ${payload.selectedSize}) added to your shopping bag.`,
        });
      }

      if (options.openDrawer === true) {
        setIsCartOpen(true);
      }
    },
    [currentItems, userId]
  );

  const updateQuantity = useCallback(
    (id: string, newQuantity: number) => {
      setItems((prevItems) => {
        if (newQuantity <= 0) {
          const filtered = prevItems.filter((item) => item.id !== id);
          if (userId) saveFirestoreCart(userId, filtered);
          else saveGuestCart(filtered);
          return filtered;
        }

        const updated = prevItems.map((item) => {
          if (item.id === id) {
            const cappedQty = Math.min(newQuantity, item.maxStock || 5, 5);
            return { ...item, quantity: cappedQty };
          }
          return item;
        });

        if (userId) saveFirestoreCart(userId, updated);
        else saveGuestCart(updated);
        return updated;
      });
    },
    [userId]
  );

  const removeItem = useCallback(
    (id: string) => {
      const itemToRemove = items.find((item) => item.id === id);

      setItems((prevItems) => {
        const filtered = prevItems.filter((item) => item.id !== id);
        if (userId) saveFirestoreCart(userId, filtered);
        else saveGuestCart(filtered);
        return filtered;
      });

      // Dispatch notification exactly once OUTSIDE the state updater
      if (itemToRemove) {
        toast.info('Item Removed', {
          description: `${itemToRemove.name} (Size ${itemToRemove.selectedSize}) removed from bag.`,
        });
      }
    },
    [items, userId]
  );

  const clearCart = useCallback(() => {
    persistItems([]);
    setAppliedCoupon(null);
  }, [persistItems]);

  const clearPurchasedItems = useCallback(
    (purchasedIds: string[]) => {
      setItems((prevItems) => {
        const remaining = prevItems.filter((item) => !purchasedIds.includes(item.id));
        if (userId) {
          saveFirestoreCart(userId, remaining);
        } else {
          saveGuestCart(remaining);
        }
        return remaining;
      });
      setAppliedCoupon(null);
    },
    [userId]
  );

  // 5. Calculations
  const itemCount = useMemo(
    () => currentItems.reduce((sum, item) => sum + item.quantity, 0),
    [currentItems]
  );

  const subtotal = useMemo(
    () => currentItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [currentItems]
  );

  // 5. Coupon Actions (Resolves INT-01 + item/category scoping)
  const couponItemsPayload = useMemo(
    () =>
      currentItems.map((item) => ({
        productId: String(item.productId),
        price: item.price,
        quantity: item.quantity,
      })),
    [currentItems]
  );

  const applyCoupon = useCallback(
    async (code: string): Promise<{ success: boolean; message: string }> => {
      const res = await validateCoupon(code, subtotal, userId ?? undefined, couponItemsPayload);
      if (!res.valid) {
        toast.error('Coupon Not Applied', {
          description: res.error || 'Invalid or expired promotional code.',
        });
        return { success: false, message: res.error || 'Invalid coupon' };
      }

      const discount = res.discountAmount || 0;
      setAppliedCoupon({
        code: res.code || code.toUpperCase(),
        discountAmount: discount,
        description: res.description,
      });
      setAppliedCouponOwnerId(userId);

      toast.success('Coupon Applied', {
        description: `Promo code ${res.code} applied: ₹${discount.toLocaleString('en-IN')} savings.`,
      });

      return {
        success: true,
        message: `Applied coupon ${res.code} with ₹${discount.toLocaleString('en-IN')} discount.`,
      };
    },
    [subtotal, userId, couponItemsPayload]
  );

  const removeCoupon = useCallback(() => {
    if (currentAppliedCoupon) {
      const code = currentAppliedCoupon.code;
      setAppliedCoupon(null);
      setAppliedCouponOwnerId(null);
      toast.info('Coupon Removed', {
        description: `Promotional code ${code} was removed from your bag.`,
      });
    }
  }, [currentAppliedCoupon]);

  // Real-time synchronization: Invalidate coupon if deactivated or deleted in Admin Console
  useRealtimeSync({
    table: 'coupons',
    channelSuffix: 'cart-coupons',
    enabled: currentItems.length > 0 || Boolean(currentAppliedCoupon),
    onUpdate: (updatedRow: any) => {
      if (
        currentAppliedCoupon &&
        updatedRow.code?.toUpperCase() === currentAppliedCoupon.code.toUpperCase()
      ) {
        if (updatedRow.is_active === false) {
          setAppliedCoupon(null);
          setAppliedCouponOwnerId(null);
          toast.info('Coupon Deactivated', {
            description: `Coupon ${currentAppliedCoupon.code} has been deactivated by administration and removed from your bag.`,
          });
        }
      }
    },
    onDelete: (deletedRow: any) => {
      if (
        currentAppliedCoupon &&
        deletedRow.code?.toUpperCase() === currentAppliedCoupon.code.toUpperCase()
      ) {
        setAppliedCoupon(null);
        setAppliedCouponOwnerId(null);
        toast.info('Coupon Removed', {
          description: `Coupon ${currentAppliedCoupon.code} is no longer valid.`,
        });
      }
    },
  });

  // Re-validate applied coupon if subtotal changes
  const couponCode = currentAppliedCoupon?.code;
  const couponDiscount = currentAppliedCoupon?.discountAmount;

  useEffect(() => {
    if (couponCode && subtotal > 0) {
      validateCoupon(couponCode, subtotal, userId ?? undefined, couponItemsPayload).then((res) => {
        if (!res.valid) {
          setAppliedCoupon(null);
          toast.warning('Coupon Ineligible', {
            description: res.error || 'Cart subtotal no longer satisfies coupon minimums.',
          });
        } else if (res.discountAmount !== couponDiscount) {
          setAppliedCoupon((prev) =>
            prev ? { ...prev, discountAmount: res.discountAmount || 0 } : null
          );
        }
      });
    }
  }, [subtotal, userId, couponCode, couponDiscount, couponItemsPayload]);

  const summary = useMemo<CartSummary>(() => {
    const discountAmount = currentAppliedCoupon ? currentAppliedCoupon.discountAmount : 0;
    const estimatedTotal = Math.max(0, subtotal - discountAmount);

    return {
      itemCount,
      subtotal,
      shippingFee: 0, // Complimentary Express Shipping
      estimatedTax: 0, // Inclusive of taxes
      estimatedTotal,
      appliedCouponCode: currentAppliedCoupon ? currentAppliedCoupon.code : null,
      discountAmount,
    };
  }, [itemCount, subtotal, currentAppliedCoupon]);

  const value = useMemo(
    () => ({
      items: currentItems,
      itemCount,
      subtotal,
      summary,
      appliedCoupon: currentAppliedCoupon,
      applyCoupon,
      removeCoupon,
      isLoading,
      isSyncing,
      isCartOpen,
      openCart,
      closeCart,
      toggleCart,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      clearPurchasedItems,
    }),
    [
      currentItems,
      itemCount,
      subtotal,
      summary,
      currentAppliedCoupon,
      applyCoupon,
      removeCoupon,
      isLoading,
      isSyncing,
      isCartOpen,
      openCart,
      closeCart,
      toggleCart,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      clearPurchasedItems,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
