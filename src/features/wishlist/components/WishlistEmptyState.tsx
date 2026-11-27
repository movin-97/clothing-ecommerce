'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, ArrowRight } from 'lucide-react';
import { Button } from '@/components/shared';

export function WishlistEmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center border border-[#E8E5DF] bg-white p-8 sm:p-12">
      <div className="flex h-16 w-16 items-center justify-center rounded-full bg-[#F4F1EA] text-[#9E8975] mb-5">
        <Heart className="h-7 w-7 stroke-[1.2]" />
      </div>
      <h3 className="font-serif text-2xl sm:text-3xl font-normal text-[#141413] tracking-tight">
        Your Wishlist is Empty
      </h3>
      <p className="mt-2.5 max-w-sm text-xs sm:text-sm font-light text-[#706E6B] leading-relaxed">
        Save the silhouettes that inspire you. Click the heart icon on any garment to keep track of seasonal arrivals and limited editions.
      </p>
      <div className="mt-6 flex flex-col sm:flex-row gap-3">
        <Link href="/products">
          <Button variant="primary" size="md" className="group">
            <span>Explore All Curations</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </Button>
        </Link>
        <Link href="/collections/new-arrivals">
          <Button variant="outline" size="md">
            View New Arrivals
          </Button>
        </Link>
      </div>
    </div>
  );
}
