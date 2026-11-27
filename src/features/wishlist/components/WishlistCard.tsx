'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Trash2, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/shared';
import { useCart } from '@/features/cart';
import type { WishlistItem } from '../types';

interface WishlistCardProps {
  item: WishlistItem;
  onRemove: (productId: string) => void;
}

export function WishlistCard({ item, onRemove }: WishlistCardProps) {
  const { addItem } = useCart();
  const isOutOfStock = item.stockStatus === 'OUT_OF_STOCK';

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const handleQuickAdd = () => {
    if (isOutOfStock) return;
    // Add default size S for quick addition, or user can click into PDP for specific sizing
    addItem({
      productId: item.productId,
      productSlug: item.slug,
      name: item.name,
      sku: `SKU-${item.productId}-S`,
      selectedSize: 'S',
      selectedColor: 'Signature',
      colorHex: '#141413',
      price: item.price,
      originalPrice: item.originalPrice,
      image: item.image,
      quantity: 1,
      maxStock: 5,
      stockStatus: item.stockStatus,
    });
  };

  return (
    <div className="group relative flex flex-col bg-white border border-[#E8E5DF] overflow-hidden transition-all duration-300 hover:shadow-xs">
      {/* Editorial 3:4 Aspect Ratio Image */}
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#F4F1EA]">
        <Link href={`/products/${item.slug}`} className="block h-full w-full">
          <Image
            src={item.image}
            alt={item.name}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover object-center transition-transform duration-700 ease-out group-hover:scale-105"
          />
        </Link>

        {/* Top Badges */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1 z-10 pointer-events-none">
          {isOutOfStock ? (
            <span className="bg-[#141413]/90 backdrop-blur-xs px-2 py-0.5 text-[8.5px] font-medium tracking-widest text-[#FBFBF9] uppercase">
              Sold Out
            </span>
          ) : item.discountBadge ? (
            <span className="bg-[#9E8975] px-2 py-0.5 text-[8.5px] font-medium tracking-widest text-white uppercase">
              {item.discountBadge}
            </span>
          ) : null}
        </div>

        {/* Top-Right Remove Button */}
        <button
          type="button"
          onClick={() => onRemove(item.productId)}
          className="absolute top-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#706E6B] backdrop-blur-xs hover:text-rose-700 hover:bg-white transition-all shadow-xs"
          aria-label={`Remove ${item.name} from wishlist`}
        >
          <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
        </button>
      </div>

      {/* Card Content & Action Details */}
      <div className="p-3 sm:p-4 flex flex-col flex-1 justify-between gap-3">
        <div>
          <span className="text-[9px] font-medium tracking-[0.2em] uppercase text-[#9E8975] block truncate">
            {item.categoryName}
          </span>
          <Link
            href={`/products/${item.slug}`}
            className="mt-1 font-serif text-sm sm:text-base font-normal text-[#141413] hover:text-[#9E8975] transition-colors line-clamp-1 block"
          >
            {item.name}
          </Link>

          {/* Pricing */}
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="font-sans text-xs sm:text-sm font-medium tabular-nums text-[#141413]">
              {formatPrice(item.price)}
            </span>
            {item.originalPrice && item.originalPrice > item.price && (
              <span className="font-sans text-[11px] font-light line-through tabular-nums text-[#706E6B]/70">
                {formatPrice(item.originalPrice)}
              </span>
            )}
          </div>
        </div>

        {/* Action Button: Add to Bag or View Product */}
        <div className="pt-2 border-t border-[#E8E5DF]/70">
          {isOutOfStock ? (
            <Link href={`/products/${item.slug}`} className="block w-full">
              <Button
                variant="outline"
                size="md"
                fullWidth
                className="text-[10px] sm:text-xs tracking-[0.14em]"
              >
                View Details
              </Button>
            </Link>
          ) : (
            <Button
              variant="primary"
              size="md"
              fullWidth
              onClick={handleQuickAdd}
              leftIcon={<ShoppingBag className="h-3.5 w-3.5 stroke-[1.5]" />}
              className="text-[10px] sm:text-xs tracking-[0.14em]"
            >
              Add to Bag
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
