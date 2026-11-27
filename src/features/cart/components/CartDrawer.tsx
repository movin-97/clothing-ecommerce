'use client';

import React, { useEffect, useRef } from 'react';
import { X, ShoppingBag } from 'lucide-react';
import { useCart } from '../context/CartContext';
import { CartItemRow } from './CartItemRow';
import { CartSummary } from './CartSummary';
import { CartEmptyState } from './CartEmptyState';

export function CartDrawer() {
  const {
    items,
    itemCount,
    summary,
    isCartOpen,
    closeCart,
    updateQuantity,
    removeItem,
  } = useCart();

  const drawerRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // 1. Lock background scrolling when drawer is open
  useEffect(() => {
    if (isCartOpen) {
      document.body.style.overflow = 'hidden';
      // Auto-focus the close button for accessibility
      setTimeout(() => closeButtonRef.current?.focus(), 50);
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.body.style.overflow = '';
    };
  }, [isCartOpen]);

  // 2. Dismiss on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isCartOpen) {
        closeCart();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isCartOpen, closeCart]);

  if (!isCartOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 overflow-hidden"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
    >
      {/* Semi-transparent backdrop with blur */}
      <div
        className="fixed inset-0 bg-[#141413]/50 backdrop-blur-xs transition-opacity duration-300 animate-in fade-in"
        onClick={closeCart}
        aria-hidden="true"
      />

      <div className="fixed inset-y-0 right-0 flex max-w-full pl-0 sm:pl-10 w-full sm:w-auto">
        <aside
          ref={drawerRef}
          aria-label="Shopping bag"
          className="relative w-full sm:w-screen sm:max-w-md bg-[#FBFBF9] shadow-2xl flex flex-col border-l border-[#E8E5DF] animate-in slide-in-from-right duration-300 overflow-x-hidden"
        >
          {/* Drawer Header */}
          <div className="flex items-center justify-between px-4 sm:px-6 py-4 sm:py-5 border-b border-[#E8E5DF] bg-white">
            <div className="flex items-center gap-2 sm:gap-2.5">
              <ShoppingBag className="h-4 w-4 stroke-[1.4] text-[#141413]" />
              <h2
                id="cart-drawer-title"
                className="font-serif text-base sm:text-lg font-normal text-[#141413] tracking-tight"
              >
                Shopping Bag
              </h2>
              {itemCount > 0 && (
                <span className="rounded-full bg-[#141413] px-2 py-0.5 text-[9px] sm:text-[10px] font-medium text-white tracking-wider">
                  {itemCount}
                </span>
              )}
            </div>

            {/* Close Button */}
            <button
              ref={closeButtonRef}
              type="button"
              onClick={closeCart}
              className="p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] rounded-full transition-colors focus-visible:ring-2 focus-visible:ring-[#141413]"
              aria-label="Close shopping bag drawer"
            >
              <X className="h-4 w-4 stroke-[1.5]" />
            </button>
          </div>

          {/* Drawer Body: Scrollable Item List */}
          <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 sm:px-6 py-2">
            {items.length === 0 ? (
              <CartEmptyState isDrawer={true} onCloseDrawer={closeCart} />
            ) : (
              <div className="divide-y divide-transparent">
                {items.map((item) => (
                  <CartItemRow
                    key={item.id}
                    item={item}
                    compact={true}
                    onUpdateQuantity={updateQuantity}
                    onRemove={removeItem}
                    onNavigate={closeCart}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Drawer Footer: Order Summary & Checkout Action */}
          {items.length > 0 && (
            <div className="border-t border-[#E8E5DF] bg-white p-4 sm:p-6 shadow-xs overflow-x-hidden">
              <CartSummary
                summary={summary}
                isDrawer={true}
                onCloseDrawer={closeCart}
              />
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
