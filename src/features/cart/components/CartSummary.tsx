'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ShieldCheck,
  Truck,
  RotateCcw,
  Tag,
  X,
  MapPin,
} from 'lucide-react';
import { Button } from '@/components/shared';
import type { CartSummary as CartSummaryType } from '../types';
import { useCart } from '../context/CartContext';
import { useBusinessSettings } from '@/features/store-settings';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import {
  calculateShippingEstimate,
  isValidIndianPincode,
  type ShippingQuoteResult,
} from '@/lib/shipping/india-shipping';

interface CartSummaryProps {
  summary: CartSummaryType;
  isDrawer?: boolean;
  onCloseDrawer?: () => void;
}

export function CartSummary({
  summary,
  isDrawer = false,
  onCloseDrawer,
}: CartSummaryProps) {
  const { appliedCoupon, applyCoupon, removeCoupon } = useCart();
  const { freeShippingThreshold, maxShippingCap, returnWindowDays } =
    useBusinessSettings();
  const [couponCode, setCouponCode] = useState('');
  const [isApplying, setIsApplying] = useState(false);

  const [pincode, setPincode] = useState('');
  const [checkedPincode, setCheckedPincode] = useState('');
  const [shippingQuote, setShippingQuote] = useState<ShippingQuoteResult | null>(null);
  const [isCheckingPin, setIsCheckingPin] = useState(false);

  const postDiscountSubtotal = Math.max(0, summary.subtotal - summary.discountAmount);
  const threshold = freeShippingThreshold || 1500;
  const qualifiesFree = postDiscountSubtotal >= threshold;
  const amountRemainingForFree = Math.max(0, threshold - postDiscountSubtotal);

  // Re-run shipping quote automatically when cart subtotal after discount changes
  useEffect(() => {
    if (!checkedPincode || !isValidIndianPincode(checkedPincode)) return;
    let isMounted = true;
    const supabase = getSupabaseBrowserClient();
    if (supabase) {
      supabase
        .rpc('calculate_shipping_quote', {
          p_pincode: checkedPincode,
          p_merchandise_subtotal: postDiscountSubtotal,
          p_weight_grams: Math.max(500, summary.itemCount * 500),
        })
        .then(({ data, error }) => {
          if (!isMounted) return;
          if (!error && data && typeof data === 'object') {
            setShippingQuote(data as ShippingQuoteResult);
          }
        });
    }
    return () => {
      isMounted = false;
    };
  }, [postDiscountSubtotal, summary.itemCount, checkedPincode]);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    setIsApplying(true);
    await applyCoupon(couponCode);
    setCouponCode('');
    setIsApplying(false);
  };

  const handleEstimateShipping = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = pincode.trim();
    setCheckedPincode(cleanPin);
    if (!isValidIndianPincode(cleanPin)) {
      setShippingQuote(
        calculateShippingEstimate({
          pincode: cleanPin,
          merchandiseSubtotalAfterDiscount: postDiscountSubtotal,
          weightGrams: Math.max(500, summary.itemCount * 500),
          freeShippingThreshold: threshold,
          maxShippingCap,
        })
      );
      return;
    }

    setIsCheckingPin(true);
    try {
      const supabase = getSupabaseBrowserClient();
      if (supabase) {
        const { data, error } = await supabase.rpc('calculate_shipping_quote', {
          p_pincode: cleanPin,
          p_merchandise_subtotal: postDiscountSubtotal,
          p_weight_grams: Math.max(500, summary.itemCount * 500),
        });
        if (!error && data && typeof data === 'object') {
          setShippingQuote(data as ShippingQuoteResult);
          return;
        }
      }
      setShippingQuote(
        calculateShippingEstimate({
          pincode: cleanPin,
          merchandiseSubtotalAfterDiscount: postDiscountSubtotal,
          weightGrams: Math.max(500, summary.itemCount * 500),
          freeShippingThreshold: threshold,
          maxShippingCap,
        })
      );
    } finally {
      setIsCheckingPin(false);
    }
  };

  const formatPrice = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const hasItems = summary.itemCount > 0;
  const computedShippingFee = qualifiesFree
    ? 0
    : shippingQuote && shippingQuote.valid && shippingQuote.isServiceable
    ? shippingQuote.shippingFee
    : 0;
  const totalWithShipping = postDiscountSubtotal + computedShippingFee;

  return (
    <div className="space-y-4">
      {/* Free Shipping Progress Nudge */}
      {hasItems && (
        <div
          className={`p-3 border text-xs ${
            qualifiesFree
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-[#FAF8F5] border-[#E8E5DF] text-[#141413]'
          }`}
        >
          {qualifiesFree ? (
            <span>
              Your order qualifies for <strong>FREE shipping</strong> across India.
            </span>
          ) : (
            <span>
              Add <strong>{formatPrice(amountRemainingForFree)}</strong> more (after discounts) for{' '}
              <strong>FREE shipping</strong> on orders ≥ {formatPrice(threshold)}.
            </span>
          )}
        </div>
      )}

      {/* Promotional Coupon Block */}
      {hasItems && (
        <div className="border border-[#E8E5DF] rounded p-3 bg-[#FBFBF9] space-y-2">
          {appliedCoupon ? (
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-1.5">
                <Tag className="w-3.5 h-3.5 text-[#9E8975]" />
                <span className="font-mono font-bold text-[#141413]">
                  {appliedCoupon.code}
                </span>
                <span className="text-emerald-700 font-medium">
                  (-{formatPrice(appliedCoupon.discountAmount)})
                </span>
              </div>
              <button
                type="button"
                onClick={removeCoupon}
                className="text-[#706E6B] hover:text-[#141413] p-1 rounded transition-colors cursor-pointer"
                title="Remove coupon"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <form onSubmit={handleApplyCoupon} className="flex gap-2">
              <input
                type="text"
                placeholder="Coupon code"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                className="flex-1 min-w-0 px-2.5 py-1.5 text-xs font-mono uppercase bg-white border border-[#E8E5DF] rounded focus:outline-none focus:border-[#141413]"
              />
              <button
                type="submit"
                disabled={isApplying || !couponCode.trim()}
                className="px-3 py-1.5 bg-[#141413] text-white text-xs font-medium rounded hover:bg-[#2A2927] transition-colors disabled:opacity-50 cursor-pointer"
              >
                {isApplying ? 'Applying...' : 'Apply'}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Pincode Shipping Estimator */}
      {hasItems && !qualifiesFree && (
        <div className="border border-[#E8E5DF] p-3 bg-white space-y-2">
          <p className="text-[11px] font-medium text-[#141413] flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-[#9E8975]" />
            <span>Estimate Shipping by Delivery PIN Code</span>
          </p>
          <form onSubmit={handleEstimateShipping} className="flex gap-2">
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="6-digit PIN code"
              value={pincode}
              onChange={(e) =>
                setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))
              }
              className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-[#FBFBF9] border border-[#E8E5DF] focus:outline-none focus:border-[#141413]"
            />
            <button
              type="submit"
              disabled={isCheckingPin || !pincode}
              className="px-3 py-1.5 border border-[#141413] text-[#141413] text-xs font-medium hover:bg-[#141413] hover:text-white transition-colors disabled:opacity-40 cursor-pointer"
            >
              {isCheckingPin ? '...' : 'Estimate'}
            </button>
          </form>
          {shippingQuote && !shippingQuote.valid && (
            <p className="text-[11px] text-rose-700">{shippingQuote.error}</p>
          )}
          {shippingQuote && shippingQuote.valid && !shippingQuote.isServiceable && (
            <p className="text-[11px] text-rose-700">{shippingQuote.error}</p>
          )}
        </div>
      )}

      {/* Itemized Calculation Block (GST Inclusive) */}
      <div className="space-y-2.5 text-xs text-[#55534E]">
        <div className="flex justify-between items-baseline gap-2">
          <span>
            Subtotal ({summary.itemCount}{' '}
            {summary.itemCount === 1 ? 'item' : 'items'})
          </span>
          <span className="font-sans font-medium tabular-nums text-[#141413] shrink-0 text-right">
            {formatPrice(summary.subtotal)}
          </span>
        </div>

        {summary.discountAmount > 0 && (
          <div className="flex justify-between items-baseline gap-2 text-emerald-800">
            <span className="flex items-center gap-1">
              <Tag className="w-3 h-3" />
              Coupon Discount
            </span>
            <span className="font-sans font-semibold tabular-nums shrink-0 text-right">
              -{formatPrice(summary.discountAmount)}
            </span>
          </div>
        )}

        <div className="flex justify-between items-center gap-2">
          <span>
            Shipping
            {shippingQuote?.stateName && !qualifiesFree
              ? ` (${shippingQuote.stateName})`
              : ''}
          </span>
          {qualifiesFree ? (
            <span className="text-[10px] sm:text-[11px] font-semibold tracking-wider uppercase text-emerald-800 bg-emerald-50 px-2 py-0.5 shrink-0">
              FREE
            </span>
          ) : shippingQuote && shippingQuote.valid && shippingQuote.isServiceable ? (
            <span className="font-sans font-medium tabular-nums text-[#141413]">
              {formatPrice(shippingQuote.shippingFee)}
            </span>
          ) : (
            <span className="text-[11px] text-[#706E6B]">Calculated at checkout</span>
          )}
        </div>

        <div className="flex justify-between items-center gap-2 text-[11px] text-[#706E6B] pt-1">
          <span>Taxes (GST)</span>
          <span className="shrink-0 text-right">Inclusive of all taxes</span>
        </div>

        <div className="border-t border-[#E8E5DF] pt-3 flex justify-between items-baseline gap-2">
          <span className="text-xs sm:text-sm font-semibold text-[#141413]">
            Estimated Total
          </span>
          <span className="font-sans font-bold tabular-nums text-base sm:text-lg text-[#141413] shrink-0 text-right">
            {formatPrice(totalWithShipping)}
          </span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="pt-2 space-y-2.5">
        {isDrawer ? (
          <>
            <Link href="/bag" onClick={onCloseDrawer} className="block w-full">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                className="group"
                disabled={!hasItems}
                rightIcon={
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                }
              >
                View Shopping Bag
              </Button>
            </Link>
            <button
              type="button"
              onClick={onCloseDrawer}
              className="w-full text-center text-xs text-[#55534E] hover:text-[#141413] py-1 transition-colors cursor-pointer"
            >
              Continue Shopping
            </button>
          </>
        ) : (
          <>
            <Link href="/checkout" className="block w-full">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                className="group"
                disabled={!hasItems}
                rightIcon={
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                }
              >
                Proceed to Checkout
              </Button>
            </Link>
            <div className="text-center pt-1">
              <span className="text-[11px] text-[#55534E]">
                Secure checkout powered by Razorpay.
              </span>
            </div>
          </>
        )}
      </div>

      <div className="border-t border-[#E8E5DF] pt-4 grid grid-cols-3 gap-2 text-center text-[10px] text-[#55534E]">
        <div className="flex flex-col items-center gap-1">
          <Truck className="h-3.5 w-3.5 stroke-[1.4] text-[#9E8975]" />
          <span>Pan-India Shipping</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <RotateCcw className="h-3.5 w-3.5 stroke-[1.4] text-[#9E8975]" />
          <span>{returnWindowDays || 7}-Day Returns</span>
        </div>
        <div className="flex flex-col items-center gap-1">
          <ShieldCheck className="h-3.5 w-3.5 stroke-[1.4] text-[#9E8975]" />
          <span>Verified Quality</span>
        </div>
      </div>
    </div>
  );
}
