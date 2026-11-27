'use client';

import React from 'react';
import type { WishlistItem } from '../types';
import { WishlistCard } from './WishlistCard';

interface WishlistGridProps {
  items: WishlistItem[];
  onRemove: (productId: string) => void;
}

export function WishlistGrid({ items, onRemove }: WishlistGridProps) {
  return (
    <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-3.5 sm:gap-6 md:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
      {items.map((item) => (
        <WishlistCard
          key={item.productId}
          item={item}
          onRemove={onRemove}
        />
      ))}
    </div>
  );
}
