'use client';

import { useState } from 'react';
import { X } from 'lucide-react';

export function AnnouncementBar() {
  const [isVisible, setIsVisible] = useState(true);

  if (!isVisible) return null;

  return (
    <div className="relative overflow-hidden bg-[#141413] px-2 py-1.5 text-center text-[11px] leading-5 text-[#FBFBF9] transition-all duration-300 sm:px-3 sm:py-2 sm:text-xs sm:tracking-[0.04em]">
      <div className="mx-auto flex max-w-7xl items-center justify-center px-7 sm:px-8">
        <p className="whitespace-nowrap font-normal text-center">
          Free Shipping on Orders ₹1,500 and Above
        </p>
      </div>
      <button
        type="button"
        onClick={() => setIsVisible(false)}
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#FBFBF9]/70 transition hover:text-[#FBFBF9]"
        aria-label="Dismiss announcement"
      >
        <X className="h-3 w-3 stroke-[1.5]" />
      </button>
    </div>
  );
}
