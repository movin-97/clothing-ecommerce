'use client';

import React from 'react';
import Link from 'next/link';
import { ShoppingBag, ArrowLeft, Trash2 } from 'lucide-react';
import { Breadcrumb, Spinner } from '@/components/shared';
import { useCart, CartItemRow, CartSummary, CartEmptyState } from '@/features/cart';

export function BagClientView() {
  const { items, itemCount, summary, updateQuantity, removeItem, clearCart, isLoading } = useCart();

  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb Trail */}
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Shopping Bag' },
          ]}
          className="mb-6"
        />

        {/* Page Title Block */}
        <div className="border-b border-[#E8E5DF] pb-6 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1">
            <span className="text-[10px] font-medium tracking-[0.24em] uppercase text-[#9E8975]">
              Private Bag
            </span>
            <h1 className="font-serif text-3xl sm:text-4xl font-normal text-[#141413] tracking-tight flex items-center gap-3">
              <span>Shopping Bag</span>
              {itemCount > 0 && (
                <span className="text-sm font-sans font-light text-[#706E6B] rounded-full bg-[#F4F1EA] px-2.5 py-0.5 border border-[#E8E5DF]">
                  {itemCount} {itemCount === 1 ? 'garment' : 'garments'}
                </span>
              )}
            </h1>
          </div>

          {items.length > 0 && (
            <button
              type="button"
              onClick={clearCart}
              className="inline-flex items-center gap-1.5 text-xs text-[#706E6B] hover:text-rose-700 transition-colors self-start sm:self-auto py-1"
            >
              <Trash2 className="h-3.5 w-3.5 stroke-[1.4]" />
              <span>Clear Bag</span>
            </button>
          )}
        </div>

        {/* Content Area */}
        {isLoading ? (
          <div className="py-20 text-center text-xs text-[#706E6B] font-light">
            <p>Loading your shopping bag</p>
            <h1 className='mt-5'><Spinner size='lg' /></h1>
          </div>
        ) : items.length === 0 ? (
          <div className="bg-white border border-[#E8E5DF] py-12 rounded-xs shadow-2xs">
            <CartEmptyState />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Left Column: Cart Items List */}
            <div className="lg:col-span-8">
              <div className="bg-white border border-[#E8E5DF] p-6 sm:p-8 shadow-2xs divide-y divide-transparent">
                {items.map((item) => (
                  <CartItemRow
                    key={item.id}
                    item={item}
                    compact={false}
                    onUpdateQuantity={updateQuantity}
                    onRemove={removeItem}
                  />
                ))}
              </div>

              {/* Continue Shopping Link */}
              <div className="mt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-[#706E6B]">
                <Link
                  href="/products"
                  className="inline-flex items-center gap-2 hover:text-[#141413] transition-colors"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Continue Exploring Curations</span>
                </Link>
                <span>Express delivery on all orders across India</span>
              </div>
            </div>

            {/* Right Column: Sticky Order Summary */}
            <div className="lg:col-span-4">
              <div className="sticky top-28 bg-white border border-[#E8E5DF] p-6 sm:p-8 shadow-2xs">
                <h2 className="font-serif text-lg font-normal text-[#141413] tracking-tight pb-4 border-b border-[#E8E5DF] mb-4">
                  Order Summary
                </h2>
                <CartSummary summary={summary} isDrawer={false} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
