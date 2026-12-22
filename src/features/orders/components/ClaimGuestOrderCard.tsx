'use client';

import React, { useState } from 'react';
import { CheckCircle2, Link2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/shared';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

interface ClaimGuestOrderCardProps {
  accountEmail: string;
  initialOrderReference?: string;
  onOrderClaimed: () => Promise<void> | void;
}

type ClaimStep = 'collapsed' | 'request_otp' | 'verify_otp' | 'claimed';

/**
 * Secure guest-order claiming card for permanently authenticated customers.
 * Reuses the guest-order-tracking Edge Function:
 *   1. request_otp  -> zero-enumeration OTP dispatched to original checkout email
 *   2. verify_otp   -> issues single-use CLAIM grant (purpose: 'CLAIM')
 *   3. claim_order  -> verifies permanent user JWT + confirmed email match and calls
 *                      claim_guest_order_atomic() with auth.uid() server-side.
 */
export function ClaimGuestOrderCard({
  accountEmail,
  initialOrderReference = '',
  onOrderClaimed,
}: ClaimGuestOrderCardProps) {
  const [step, setStep] = useState<ClaimStep>(initialOrderReference ? 'request_otp' : 'collapsed');
  const [orderReference, setOrderReference] = useState(initialOrderReference);
  const [contactEmail, setContactEmail] = useState(accountEmail);
  const [otp, setOtp] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const ref = orderReference.trim();
    const email = contactEmail.trim().toLowerCase();
    if (!ref) {
      setError('Please enter your order ID or order number.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError('Please enter the email address used during guest checkout.');
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Order claiming service is currently unavailable.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { data, error: fnError } = await supabase.functions.invoke('guest-order-tracking', {
        body: {
          action: 'request_otp',
          orderReference: ref,
          contact: email,
        },
      });

      if (fnError) {
        setError('Unable to send a verification code right now. Please try again.');
        return;
      }

      const payload = (data ?? {}) as { message?: string; error?: string };
      if (payload.error) {
        setError(payload.error);
        return;
      }

      setInfoMessage(
        payload.message ||
          'If the order reference matches our records, a one-time verification code has been sent to your checkout email.'
      );
      setStep('verify_otp');
    } catch {
      setError('Unable to send a verification code right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyAndClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const cleanOtp = otp.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setError('Please enter the 6-digit verification code.');
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Order claiming service is currently unavailable.');
      return;
    }

    setIsSubmitting(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setError('Please sign in to your registered account to claim this order.');
        return;
      }

      // Step 1: Verify OTP and obtain single-use CLAIM grant
      const { data: verifyData, error: verifyErr } = await supabase.functions.invoke(
        'guest-order-tracking',
        {
          body: {
            action: 'verify_otp',
            orderReference: orderReference.trim(),
            contact: contactEmail.trim().toLowerCase(),
            otp: cleanOtp,
            purpose: 'CLAIM',
          },
        }
      );

      if (verifyErr) {
        setError('Invalid or expired verification code. Please check the code and try again.');
        return;
      }

      const verifyPayload = (verifyData ?? {}) as {
        success?: boolean;
        trackingToken?: string;
        error?: string;
      };

      if (!verifyPayload.success || !verifyPayload.trackingToken) {
        setError(verifyPayload.error || 'Invalid or expired verification code.');
        return;
      }

      // Step 2: Explicitly claim the order using verified permanent JWT
      const { data: claimData, error: claimErr } = await supabase.functions.invoke(
        'guest-order-tracking',
        {
          body: {
            action: 'claim_order',
            claimToken: verifyPayload.trackingToken,
          },
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        }
      );

      if (claimErr) {
        setError('This order could not be added to your account. Ensure your verified email matches the original checkout email.');
        return;
      }

      const claimPayload = (claimData ?? {}) as { success?: boolean; error?: string };
      if (!claimPayload.success) {
        setError(claimPayload.error || 'This order could not be added to your account.');
        return;
      }

      setStep('claimed');
      setOtp('');
      await onOrderClaimed();
    } catch {
      setError('Unable to complete order claim right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (step === 'claimed') {
    return (
      <div className="border border-[#A7F3D0] bg-[#ECFDF5] p-4 sm:p-5 flex items-start gap-3">
        <CheckCircle2 className="h-5 w-5 text-[#047857] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="text-sm font-medium text-[#047857]">
            Your previous guest order has been successfully added to your account.
          </p>
          <p className="text-xs text-[#065F46]">
            It is now available in your order history below with all original items, payment details, and invoices intact.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="border border-[#E8E5DF] bg-white p-4 sm:p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-3">
          <Link2 className="h-4 w-4 text-[#9E8975] shrink-0 mt-1" />
          <div>
            <h2 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#141413]">
              Placed an Order as a Guest?
            </h2>
            <p className="text-xs text-[#706E6B] mt-0.5">
              Verify ownership of a previous guest order to securely add it to your account history.
            </p>
          </div>
        </div>
        {step === 'collapsed' && (
          <Button variant="outline" size="sm" onClick={() => setStep('request_otp')}>
            Add Guest Order
          </Button>
        )}
      </div>

      {step === 'request_otp' && (
        <form onSubmit={handleRequestOtp} className="space-y-3 border-t border-[#E8E5DF] pt-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="claim-order-ref"
                className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#55534E] mb-1"
              >
                Order ID / Number
              </label>
              <input
                id="claim-order-ref"
                type="text"
                value={orderReference}
                onChange={(e) => setOrderReference(e.target.value)}
                placeholder="Paste your order reference"
                className="w-full h-10 px-3 border border-[#E8E5DF] bg-[#FBFBF9] text-sm text-[#141413] focus:border-[#141413] focus:outline-hidden"
                required
              />
            </div>
            <div>
              <label
                htmlFor="claim-contact-email"
                className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#55534E] mb-1"
              >
                Guest Checkout Email
              </label>
              <input
                id="claim-contact-email"
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-10 px-3 border border-[#E8E5DF] bg-[#FBFBF9] text-sm text-[#141413] focus:border-[#141413] focus:outline-hidden"
                required
              />
            </div>
          </div>
          <p className="flex items-center gap-1.5 text-[11px] text-[#706E6B]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#9E8975] shrink-0" />
            <span>For security, the guest checkout email must match your verified account email.</span>
          </p>
          {error && <p className="text-xs text-[#991B1B]">{error}</p>}
          <div className="flex items-center gap-3">
            <Button type="submit" variant="primary" size="sm" isLoading={isSubmitting}>
              Send Verification Code
            </Button>
            <button
              type="button"
              onClick={() => {
                setStep('collapsed');
                setError(null);
              }}
              className="text-xs text-[#706E6B] underline hover:text-[#141413] cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {step === 'verify_otp' && (
        <form onSubmit={handleVerifyAndClaim} className="space-y-3 border-t border-[#E8E5DF] pt-4">
          {infoMessage && (
            <p className="text-xs text-[#55534E] bg-[#F4F1EA] border border-[#E8E5DF] px-3 py-2">
              {infoMessage}
            </p>
          )}
          <div className="max-w-xs">
            <label
              htmlFor="claim-otp"
              className="block text-[10px] font-semibold uppercase tracking-[0.14em] text-[#55534E] mb-1"
            >
              6-Digit Verification Code
            </label>
            <input
              id="claim-otp"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="000000"
              className="w-full h-10 px-3 border border-[#E8E5DF] bg-[#FBFBF9] font-mono tracking-[0.3em] text-sm text-[#141413] focus:border-[#141413] focus:outline-hidden"
              required
            />
          </div>
          {error && <p className="text-xs text-[#991B1B]">{error}</p>}
          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" variant="primary" size="sm" isLoading={isSubmitting}>
              Verify &amp; Add to My Orders
            </Button>
            <button
              type="button"
              onClick={() => {
                setStep('request_otp');
                setOtp('');
                setError(null);
              }}
              className="text-xs text-[#706E6B] underline hover:text-[#141413] cursor-pointer"
            >
              Back / Resend Code
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
