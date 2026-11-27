'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { useBusinessSettings } from '@/features/store-settings';

export function AnnouncementBar() {
  const [isVisible, setIsVisible] = useState(true);
  const { freeShippingThreshold, returnWindowDays } = useBusinessSettings();

  if (!isVisible) return null;

  const formattedThreshold = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(freeShippingThreshold || 1500);

  return (
    <div className="relative bg-[#141413] px-3 py-1.5 sm:py-2 text-center text-[10px] sm:text-xs tracking-[0.12em] sm:tracking-[0.14em] text-[#FBFBF9] uppercase overflow-hidden transition-all duration-300">
      <div className="mx-auto flex max-w-7xl items-center justify-center px-8">
        <p className="font-normal truncate max-w-full text-center">
          Complimentary shipping across India on orders {formattedThreshold} &amp; above
          <span className="mx-2 hidden lg:inline opacity-40">•</span>
          <span className="hidden lg:inline opacity-80">
            {returnWindowDays || 7}-day doorstep returns &amp; exchanges
          </span>
        </p>
      </div>
      <button
        type="button"
        onClick={() => setIsVisible(false)}
        className="absolute right-2 sm:right-3 top-1/2 -translate-y-1/2 p-1 text-[#FBFBF9]/70 hover:text-[#FBFBF9] transition"
        aria-label="Dismiss announcement"
      >
        <X className="h-3 w-3 stroke-[1.5]" />
      </button>
    </div>
  );
}
