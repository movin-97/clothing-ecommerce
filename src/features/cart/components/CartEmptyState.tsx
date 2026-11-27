'use client';

import React from 'react';
import Link from 'next/link';
import { ShoppingBag, ArrowRight } from 'lucide-react';
import { Button } from '@/components/shared';

interface CartEmptyStateProps {
  onCloseDrawer?: () => void;
  isDrawer?: boolean;
}

export function CartEmptyState({ onCloseDrawer, isDrawer = false }: CartEmptyStateProps) {
  const inDrawer = isDrawer || Boolean(onCloseDrawer);

  return (
    <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F4F1EA] text-[#9E8975] mb-5 shrink-0">
        <ShoppingBag className="h-7 w-7 stroke-[1.2]" />
      </div>
      <h3 className="font-serif text-2xl font-normal text-[#141413] tracking-tight">
        Your Shopping Bag is Empty
      </h3>
      <p className="mt-2 max-w-xs text-xs font-light text-[#706E6B] leading-relaxed">
        Discover handcrafted Chanderi kurtas, fluid silk slip dresses, and bespoke seasonal lookbook curations.
      </p>
      <div
        className={`mt-6 flex gap-2.5 items-center justify-center w-full ${
          inDrawer ? 'flex-col max-w-xs mx-auto' : 'flex-col sm:flex-row max-w-md mx-auto'
        }`}
      >
        <Link
          href="/collections/new-arrivals"
          onClick={onCloseDrawer}
          className={inDrawer ? 'w-full' : 'w-full sm:w-auto'}
        >
          <Button
            variant="primary"
            size="md"
            fullWidth={inDrawer}
            className="group"
            rightIcon={
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            }
          >
            Explore New Arrivals
          </Button>
        </Link>
        <Link
          href="/products"
          onClick={onCloseDrawer}
          className={inDrawer ? 'w-full' : 'w-full sm:w-auto'}
        >
          <Button variant="outline" size="md" fullWidth={inDrawer}>
            View All Curations
          </Button>
        </Link>
      </div>
    </div>
  );
}
