'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Route-Level Error Boundary for Checkout (/checkout)
// Gracefully catches checkout runtime errors, preventing fallback to global error.tsx
// ==============================================================================

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertCircle, RotateCcw, ShoppingBag } from 'lucide-react';
import { Button } from '@/components/shared';

export default function CheckoutErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('[CheckoutErrorBoundary] Caught runtime error:', error);
  }, [error]);

  return (
    <div className="min-h-[70vh] bg-[#FBFBF9] flex items-center justify-center px-4 py-16">
      <div className="max-w-md w-full bg-white border border-[#E8E5DF] p-8 text-center shadow-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-50 text-rose-600 mb-4">
          <AlertCircle className="h-6 w-6 stroke-[1.5]" />
        </div>

        <span className="text-[10px] font-medium tracking-[0.2em] uppercase text-[#9E8975]">
          Checkout Recovery
        </span>
        <h2 className="font-serif text-2xl font-normal text-[#141413] mt-1 mb-2">
          Unable to Complete Checkout
        </h2>
        <p className="text-xs text-[#706E6B] leading-relaxed mb-6">
          An unexpected interruption occurred during order processing. Your shopping bag and saved addresses remain completely safe.
        </p>

        <div className="flex flex-col gap-3">
          <Button
            variant="primary"
            size="md"
            fullWidth
            onClick={() => reset()}
            leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
          >
            Retry Checkout
          </Button>

          <Link href="/bag" className="w-full">
            <Button
              variant="outline"
              size="md"
              fullWidth
              leftIcon={<ShoppingBag className="h-3.5 w-3.5" />}
            >
              Return to Shopping Bag
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
