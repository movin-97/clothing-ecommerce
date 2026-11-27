'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, ArrowLeft, Trash2 } from 'lucide-react';
import { useWishlist, WishlistGrid, WishlistEmptyState } from '@/features/wishlist';

export function WishlistClientView() {
  const { items, itemCount, removeFromWishlist, clearWishlist, isLoading } = useWishlist();

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-4 border-b border-[#E8E5DF]">
        <div>
          <span className="text-[10px] font-medium tracking-[0.24em] uppercase text-[#9E8975]">
            Curated Favorites
          </span>
          <h1 className="font-serif text-2xl sm:text-3xl font-normal text-[#141413] tracking-tight flex items-center gap-2.5">
            <span>Saved Wishlist</span>
            {itemCount > 0 && (
              <span className="text-xs font-sans font-light text-[#706E6B] rounded-full bg-[#F4F1EA] px-2 py-0.5 border border-[#E8E5DF]">
                {itemCount}
              </span>
            )}
          </h1>
          <p className="text-xs font-light text-[#706E6B] mt-1">
            Silhouettes and limited editions saved for your private consideration.
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={clearWishlist}
            className="inline-flex items-center gap-1.5 text-xs text-[#706E6B] hover:text-rose-700 transition-colors self-start sm:self-auto py-1"
          >
            <Trash2 className="h-3.5 w-3.5 stroke-[1.4]" />
            <span>Clear Wishlist</span>
          </button>
        )}
      </div>

      {/* Grid or Empty State */}
      {isLoading ? (
        <div className="py-20 text-center text-xs text-[#706E6B] font-light">
          Loading your saved garments...
        </div>
      ) : items.length === 0 ? (
        <WishlistEmptyState />
      ) : (
        <div className="space-y-8">
          <WishlistGrid items={items} onRemove={removeFromWishlist} />
          
          <div className="pt-4 border-t border-[#E8E5DF] flex items-center justify-between text-xs text-[#706E6B]">
            <Link
              href="/products"
              className="inline-flex items-center gap-1.5 hover:text-[#141413] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Explore More Curations</span>
            </Link>
            <span>Items in wishlist are subject to warehouse availability</span>
          </div>
        </div>
      )}
    </div>
  );
}
