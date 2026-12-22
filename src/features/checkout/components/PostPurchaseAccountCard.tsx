'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, UserPlus } from 'lucide-react';
import { Button } from '@/components/shared';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

interface PostPurchaseAccountCardProps {
  orderId?: string;
  defaultEmail?: string;
  onConverted?: () => Promise<void> | void;
}

/**
 * Optional post-purchase anonymous-to-permanent account conversion card.
 * - For new emails: uses supabase.auth.updateUser({ email, password }) so the
 *   existing guest UUID and order history remain bound to the same user ID.
 * - For existing accounts (email_exists): directs the customer to sign in and
 *   securely claim the guest order without creating a duplicate account.
 */
export function PostPurchaseAccountCard({
  orderId,
  defaultEmail = '',
  onConverted,
}: PostPurchaseAccountCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [email, setEmail] = useState(defaultEmail);
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState<'idle' | 'confirmation_sent' | 'converted'>('idle');
  const [emailExistsCollision, setEmailExistsCollision] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const claimReturnUrl = orderId
    ? `/account/orders?claim=${encodeURIComponent(orderId)}`
    : '/account/orders';
  const signInAndClaimHref = `/login?returnUrl=${encodeURIComponent(claimReturnUrl)}`;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setEmailExistsCollision(false);

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (password.length < 10) {
      setError('Password must be at least 10 characters long.');
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setError('Authentication service is currently unavailable.');
      return;
    }

    setIsSubmitting(true);
    try {
      const { data, error: updateError } = await supabase.auth.updateUser({
        email: cleanEmail,
        password,
      });
      if (updateError) {
        const errCode = (updateError as { code?: string }).code || '';
        const errMsg = updateError.message.toLowerCase();
        const isExistingEmail =
          errCode === 'email_exists' ||
          errMsg.includes('already') ||
          errMsg.includes('registered');

        if (isExistingEmail) {
          setEmailExistsCollision(true);
          setError(
            'An account with this email already exists. Your guest order is safe — please sign in to add it to your existing account.'
          );
        } else {
          setError('Unable to create your account right now. Please verify your email and password and try again.');
        }
        return;
      }

      if (data.user && !data.user.is_anonymous && data.user.email_confirmed_at) {
        setStatus('converted');
        await onConverted?.();
      } else {
        setStatus('confirmation_sent');
      }
    } catch {
      setError('Unable to create your account right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (status === 'converted') {
    return (
      <div className="border border-[#A7F3D0] bg-[#ECFDF5] p-5 text-left space-y-2">
        <div className="flex items-center gap-2 text-[#047857] text-sm font-medium">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>Your account is active and this order is saved.</span>
        </div>
        <Link href="/account/orders" className="text-xs text-[#047857] underline">
          Go to My Orders
        </Link>
      </div>
    );
  }

  if (status === 'confirmation_sent') {
    return (
      <div className="border border-[#E8E5DF] bg-[#F4F1EA] p-5 text-left space-y-2">
        <p className="text-sm font-medium text-[#141413]">Confirm your email to complete setup</p>
        <p className="text-xs text-[#55534E] leading-relaxed">
          We sent a confirmation link to <strong>{email.trim().toLowerCase()}</strong>. Your guest order remains linked to this account and will be permanently saved once you verify your email.
        </p>
      </div>
    );
  }

  return (
    <div className="border border-[#E8E5DF] bg-white p-5 sm:p-6 text-left space-y-4">
      <div className="flex items-start gap-3">
        <UserPlus className="h-5 w-5 text-[#9E8975] shrink-0 mt-0.5" />
        <div className="space-y-1 flex-1">
          <h2 className="font-serif text-lg text-[#141413]">Save Your Order History</h2>
          <p className="text-xs text-[#55534E] leading-relaxed">
            Create an account to view your order history, save your delivery addresses, and enjoy faster future checkouts.
          </p>
        </div>
      </div>

      {!expanded ? (
        <div className="space-y-4 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <Button variant="primary" size="md" onClick={() => setExpanded(true)}>
              Create My Account
            </Button>
          </div>
          <div className="border-t border-[#E8E5DF] pt-4 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#141413]">
              Already have an account?
            </p>
            <p className="text-xs text-[#55534E] leading-relaxed">
              Sign in to add this order to your existing account and access your order history.
            </p>
            <Link
              href={signInAndClaimHref}
              className="inline-flex items-center justify-center px-4 py-2.5 border border-[#141413] text-[#141413] text-xs uppercase tracking-[0.12em] font-medium hover:bg-[#F4F1EA] transition-colors"
            >
              Sign In &amp; Add to My Orders
            </Link>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3 pt-1 border-t border-[#E8E5DF]">
          <div>
            <label htmlFor="convert-email" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#55534E] mb-1">
              Email Address
            </label>
            <input
              id="convert-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setEmailExistsCollision(false);
              }}
              className="w-full h-10 px-3 border border-[#E8E5DF] bg-[#FBFBF9] text-sm text-[#141413] focus:border-[#141413] focus:outline-hidden"
              required
            />
          </div>
          <div>
            <label htmlFor="convert-password" className="block text-[11px] font-semibold uppercase tracking-[0.12em] text-[#55534E] mb-1">
              Create Password (min. 10 characters)
            </label>
            <input
              id="convert-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-10 px-3 border border-[#E8E5DF] bg-[#FBFBF9] text-sm text-[#141413] focus:border-[#141413] focus:outline-hidden"
              required
              minLength={10}
            />
          </div>
          {error && <p className="text-xs text-[#991B1B] leading-relaxed">{error}</p>}
          {emailExistsCollision ? (
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                href={signInAndClaimHref}
                className="inline-flex items-center justify-center px-4 py-2.5 bg-[#141413] text-white text-xs uppercase tracking-[0.12em] font-medium hover:bg-[#9E8975] transition-colors"
              >
                Sign In &amp; Add to My Orders
              </Link>
              <button
                type="button"
                onClick={() => {
                  setExpanded(false);
                  setEmailExistsCollision(false);
                  setError(null);
                }}
                className="text-xs text-[#55534E] hover:text-[#141413] underline cursor-pointer"
              >
                Cancel
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-3">
              <Button type="submit" variant="primary" size="md" isLoading={isSubmitting}>
                Create My Account
              </Button>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="text-xs text-[#55534E] hover:text-[#141413] underline cursor-pointer"
              >
                Not now
              </button>
            </div>
          )}
        </form>
      )}
    </div>
  );
}
