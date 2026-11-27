'use client';

import React from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { Minus, Plus, Trash2, AlertCircle } from 'lucide-react';
import type { CartItem } from '../types';

interface CartItemRowProps {
  item: CartItem;
  compact?: boolean;
  onUpdateQuantity: (id: string, newQuantity: number) => void;
  onRemove: (id: string) => void;
  onNavigate?: () => void;
}

export function CartItemRow({
  item,
  compact = false,
  onUpdateQuantity,
  onRemove,
  onNavigate,
}: CartItemRowProps) {
  const isOutOfStock = item.stockStatus === 'OUT_OF_STOCK' || item.maxStock === 0;
  const isMaxReached = item.quantity >= Math.min(5, item.maxStock || 5);

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const lineTotal = item.price * item.quantity;

  return (
    <article
      className={`group relative flex gap-3.5 sm:gap-4 py-4 border-b border-[#E8E5DF] ${
        isOutOfStock ? 'opacity-65' : ''
      }`}
    >
      {/* Thumbnail with 3:4 Aspect Ratio */}
      <Link
        href={`/products/${item.productSlug}`}
        onClick={onNavigate}
        className={`relative shrink-0 overflow-hidden bg-[#F4F1EA] border border-[#E8E5DF] ${
          compact ? 'h-24 w-18' : 'h-28 w-21 sm:h-32 sm:w-24'
        }`}
      >
        <Image
          src={item.image}
          alt={item.name}
          fill
          sizes="96px"
          className="object-cover object-center transition-transform duration-500 group-hover:scale-105"
        />
        {isOutOfStock && (
          <div className="absolute inset-0 bg-[#141413]/60 flex items-center justify-center p-1 text-center">
            <span className="text-[9px] font-medium tracking-widest uppercase text-white">
              Sold Out
            </span>
          </div>
        )}
      </Link>

      {/* Details Column */}
      <div className="flex flex-1 flex-col justify-between min-w-0">
        <div>
          <div className="flex items-start justify-between gap-2">
            <Link
              href={`/products/${item.productSlug}`}
              onClick={onNavigate}
              className="font-serif text-sm sm:text-base font-normal text-[#141413] hover:text-[#9E8975] transition-colors truncate block"
            >
              {item.name}
            </Link>

            {/* Remove Action Button */}
            <button
              type="button"
              onClick={() => onRemove(item.id)}
              className="text-[#706E6B] hover:text-rose-700 transition-colors p-1 -mr-1"
              aria-label={`Remove ${item.name} size ${item.selectedSize} from bag`}
            >
              <Trash2 className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          </div>

          {/* Variant Specifiers (Size & Color) */}
          <div className="mt-1 flex items-center gap-2 text-xs text-[#706E6B] font-light">
            <span className="border border-[#E8E5DF] bg-[#F4F1EA] px-1.5 py-0.5 text-[10px] font-medium tracking-widest uppercase text-[#141413]">
              {item.selectedSize}
            </span>
            {item.selectedColor && (
              <span className="flex items-center gap-1 text-[11px]">
                <span
                  className="h-2 w-2 rounded-full border border-black/10"
                  style={{ backgroundColor: item.colorHex || '#141413' }}
                />
                <span className="truncate">{item.selectedColor}</span>
              </span>
            )}
          </div>

          {/* Unit Price Display */}
          <div className="mt-1.5 text-xs text-[#706E6B]">
            <span className="font-sans font-medium tabular-nums text-[#141413]">{formatPrice(item.price)}</span>
            {item.originalPrice && item.originalPrice > item.price && (
              <span className="ml-1.5 line-through text-[11px] font-sans tabular-nums text-[#706E6B]/70">
                {formatPrice(item.originalPrice)}
              </span>
            )}
          </div>

          {/* Out of stock warning banner */}
          {isOutOfStock && (
            <div className="mt-1.5 flex items-center gap-1 text-[10px] text-rose-700 font-medium">
              <AlertCircle className="h-3 w-3 shrink-0" />
              <span>This garment is sold out and will not be charged.</span>
            </div>
          )}
        </div>

        {/* Quantity Stepper & Line Total Bottom Row */}
        <div className="mt-2.5 flex items-center justify-between">
          {/* Stepper Controls */}
          <div className="flex items-center border border-[#E8E5DF] bg-white">
            <button
              type="button"
              onClick={() => onUpdateQuantity(item.id, item.quantity - 1)}
              disabled={item.quantity <= 1 || isOutOfStock}
              className="flex h-7 w-7 items-center justify-center text-[#141413] hover:bg-[#F4F1EA] disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
              aria-label="Decrease quantity"
            >
              <Minus className="h-3 w-3 stroke-[1.5]" />
            </button>
            <span
              className="flex h-7 w-8 items-center justify-center text-xs font-medium text-[#141413]"
              aria-label={`Quantity: ${item.quantity}`}
            >
              {item.quantity}
            </span>
            <button
              type="button"
              onClick={() => onUpdateQuantity(item.id, item.quantity + 1)}
              disabled={isMaxReached || isOutOfStock}
              className="flex h-7 w-7 items-center justify-center text-[#141413] hover:bg-[#F4F1EA] disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
              aria-label="Increase quantity"
            >
              <Plus className="h-3 w-3 stroke-[1.5]" />
            </button>
          </div>

          {/* Line Total */}
          <div className="text-right shrink-0">
            <span className="font-sans text-xs sm:text-sm font-medium tabular-nums text-[#141413]">
              {formatPrice(lineTotal)}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
