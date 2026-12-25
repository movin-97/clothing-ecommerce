'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Package, ShieldCheck, Truck, LogOut, ArrowRight } from 'lucide-react';
import { Breadcrumb, Button } from '@/components/shared';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

interface TrackedOrderSummary {
  orderId: string;
  orderReference: string;
  orderDate: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  totalAmount: number;
  currency: string;
  courierName: string | null;
  trackingNumber: string | null;
  estimatedDeliveryDate: string | null;
  items: Array<{
    name: string;
    size: string;
    color: string;
    quantity: number;
    image: string;
  }>;
}

export default function TrackOrderPage() {
  const [step, setStep] = useState<'request' | 'verify' | 'tracking'>('request');
  const [orderReference, setOrderReference] = useState('');
  const [contact, setContact] = useState('');
  const [otp, setOtp] = useState('');
  const [trackingToken, setTrackingToken] = useState<string | null>(null);
  const [order, setOrder] = useState<TrackedOrderSummary | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  // Resolve opaque QR tracking token (zero raw phone/UUID in URL) to autofill fields
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const token = new URLSearchParams(window.location.search).get('token')?.trim();
    if (!token) return;
    let active = true;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;
    supabase
      .rpc('resolve_shipping_label_token', { p_token: token })
      .then(({ data, error: rpcErr }) => {
        if (!active || rpcErr || !data || typeof data !== 'object') return;
        const res = data as { valid?: boolean; orderReference?: string; phone?: string };
        if (res.valid) {
          if (res.orderReference) setOrderReference(res.orderReference);
          if (res.phone) setContact(res.phone);
        } else {
          setError('This tracking QR link is invalid, expired, or has been revoked.');
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const invokeTracking = async (payload: Record<string, unknown>) => {
    const supabase = getSupabaseBrowserClient();
    if (!supabase) throw new Error('Tracking service is unavailable right now.');
    const { data, error: fnError } = await supabase.functions.invoke('guest-order-tracking', {
      body: payload,
    });
    if (fnError) {
      throw new Error(fnError.message || 'Unable to verify order details right now.');
    }
    return data as Record<string, unknown>;
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setIsLoading(true);
    try {
      const data = await invokeTracking({
        action: 'request_otp',
        orderReference: orderReference.trim(),
        contact: contact.trim(),
      });
      if (data.error) {
        setError(String(data.error));
        return;
      }
      setMessage(
        String(
          data.message ||
            'If the order reference matches our records, a one-time verification code has been sent.'
        )
      );
      setStep('verify');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send verification code.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);
    try {
      const data = await invokeTracking({
        action: 'verify_otp',
        orderReference: orderReference.trim(),
        contact: contact.trim(),
        otp: otp.trim(),
        purpose: 'TRACK',
      });
      if (data.error || !data.order || !data.trackingToken) {
        setError(String(data.error || 'Invalid or expired verification code.'));
        return;
      }
      setTrackingToken(String(data.trackingToken));
      setOrder(data.order as TrackedOrderSummary);
      setStep('tracking');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleRevoke = async () => {
    if (trackingToken) {
      try {
        await invokeTracking({ action: 'revoke', trackingToken });
      } catch {
        // Non-fatal
      }
    }
    setTrackingToken(null);
    setOrder(null);
    setOtp('');
    setStep('request');
  };

  return (
    <div className="min-h-screen bg-[#FBFBF9] py-10 px-4 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl space-y-6">
        <Breadcrumb items={[{ label: 'Home', href: '/' }, { label: 'Track Order' }]} />

        <div className="border-b border-[#E8E5DF] pb-5 space-y-1.5">
          <h1 className="font-serif text-3xl font-normal text-[#141413]">Track Your Order</h1>
          <p className="text-xs sm:text-sm text-[#55534E]">
            Verify your order reference and original checkout email or mobile number to view live fulfillment status without creating an account.
          </p>
        </div>

        {step === 'request' && (
          <form onSubmit={handleRequestOtp} className="border border-[#E8E5DF] bg-white p-6 space-y-4">
            <div>
              <label htmlFor="track-ref" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#55534E] mb-1.5">
                Order Reference
              </label>
              <input
                id="track-ref"
                type="text"
                value={orderReference}
                onChange={(e) => setOrderReference(e.target.value)}
                placeholder="Order number or UUID"
                className="w-full h-10 px-3 border border-[#E8E5DF] bg-[#FBFBF9] text-sm text-[#141413] focus:border-[#141413] focus:outline-hidden"
                required
              />
            </div>
            <div>
              <label htmlFor="track-contact" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#55534E] mb-1.5">
                Checkout Email or Mobile Number
              </label>
              <input
                id="track-contact"
                type="text"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder="you@example.com or 9876543210"
                className="w-full h-10 px-3 border border-[#E8E5DF] bg-[#FBFBF9] text-sm text-[#141413] focus:border-[#141413] focus:outline-hidden"
                required
              />
            </div>
            {error && <p className="text-xs text-[#991B1B]">{error}</p>}
            <Button type="submit" variant="primary" fullWidth size="lg" isLoading={isLoading}>
              Verify and Track Order
            </Button>
          </form>
        )}

        {step === 'verify' && (
          <form onSubmit={handleVerifyOtp} className="border border-[#E8E5DF] bg-white p-6 space-y-4">
            <div className="flex items-start gap-2.5 bg-[#F4F1EA] border border-[#E8E5DF] p-3 text-xs text-[#55534E]">
              <ShieldCheck className="h-4 w-4 text-[#9E8975] shrink-0 mt-0.5" />
              <span>{message}</span>
            </div>
            <div>
              <label htmlFor="track-otp" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#55534E] mb-1.5">
                6-Digit Verification Code
              </label>
              <input
                id="track-otp"
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="000000"
                className="w-full h-10 px-3 border border-[#E8E5DF] bg-[#FBFBF9] text-sm tracking-[0.3em] text-center font-mono text-[#141413] focus:border-[#141413] focus:outline-hidden"
                required
              />
            </div>
            {error && <p className="text-xs text-[#991B1B]">{error}</p>}
            <div className="flex items-center gap-3">
              <Button type="submit" variant="primary" fullWidth size="lg" isLoading={isLoading}>
                Confirm Code
              </Button>
              <button
                type="button"
                onClick={() => {
                  setStep('request');
                  setError(null);
                }}
                className="text-xs text-[#55534E] underline shrink-0 cursor-pointer"
              >
                Back
              </button>
            </div>
          </form>
        )}

        {step === 'tracking' && order && (
          <div className="border border-[#E8E5DF] bg-white p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E5DF] pb-4">
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] text-[#9E8975]">Order Reference</p>
                <p className="font-mono text-sm font-semibold text-[#141413]">{order.orderReference}</p>
              </div>
              <button
                type="button"
                onClick={() => void handleRevoke()}
                className="inline-flex items-center gap-1.5 text-xs text-[#55534E] hover:text-[#141413] underline cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" /> End Tracking Session
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <p className="text-[#706E6B] uppercase tracking-wider text-[10px]">Payment</p>
                <p className="font-semibold text-[#141413] mt-0.5">{order.paymentStatus}</p>
              </div>
              <div>
                <p className="text-[#706E6B] uppercase tracking-wider text-[10px]">Fulfillment</p>
                <p className="font-semibold text-[#141413] mt-0.5">{order.fulfillmentStatus}</p>
              </div>
              <div>
                <p className="text-[#706E6B] uppercase tracking-wider text-[10px]">Total</p>
                <p className="font-semibold text-[#141413] mt-0.5">
                  ₹{order.totalAmount.toLocaleString('en-IN')}
                </p>
              </div>
            </div>

            {(order.courierName || order.trackingNumber || order.estimatedDeliveryDate) && (
              <div className="bg-[#F4F1EA] border border-[#E8E5DF] p-4 text-xs space-y-1">
                <p className="font-semibold text-[#141413] flex items-center gap-1.5">
                  <Truck className="h-4 w-4 text-[#9E8975]" /> Shipment Details
                </p>
                {order.courierName && <p className="text-[#55534E]">Courier: {order.courierName}</p>}
                {order.trackingNumber && <p className="text-[#55534E]">Tracking No: {order.trackingNumber}</p>}
                {order.estimatedDeliveryDate && (
                  <p className="text-[#55534E]">Estimated Delivery: {order.estimatedDeliveryDate}</p>
                )}
              </div>
            )}

            <div className="space-y-2.5 border-t border-[#E8E5DF] pt-4">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#55534E] flex items-center gap-1.5">
                <Package className="h-3.5 w-3.5" /> Items Summary
              </p>
              {order.items.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs border-b border-[#E8E5DF]/60 pb-2">
                  <div>
                    <p className="font-medium text-[#141413]">{item.name}</p>
                    <p className="text-[#706E6B]">
                      {item.size && `Size ${item.size}`}
                      {item.size && item.color ? ' · ' : ''}
                      {item.color}
                    </p>
                  </div>
                  <span className="text-[#55534E]">Qty {item.quantity}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="pt-2 text-center text-xs text-[#706E6B]">
          Have a registered account?{' '}
          <Link href="/orders" className="text-[#141413] underline inline-flex items-center gap-1">
            View Full Order History <ArrowRight className="h-3 w-3" />
          </Link>
        </div>
      </div>
    </div>
  );
}
