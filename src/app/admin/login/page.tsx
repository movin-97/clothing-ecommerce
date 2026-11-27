'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Administrative Staff Portal Sign In
// ==============================================================================

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ShieldCheck, Lock, Mail, AlertCircle, ArrowRight } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { Button, Spinner } from '@/components/shared';

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) {
      setErrorMessage('Please enter both staff email and secure password.');
      return;
    }

    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setErrorMessage('Database connection unavailable. Please try again.');
      return;
    }

    setIsSubmitting(true);

    try {
      // 1. Authenticate with Supabase Auth
      const { data: authData, error: authError } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });

      if (authError || !authData.user) {
        setErrorMessage(authError?.message || 'Invalid administrative credentials.');
        setIsSubmitting(false);
        return;
      }

      // 2. Programmatically verify staff record in public.staff_roles
      const { data: staffRecord, error: staffError } = await supabase
        .from('staff_roles')
        .select('*')
        .eq('user_id', authData.user.id)
        .maybeSingle();

      if (staffError) {
        console.error('[AdminLogin] Database error verifying staff credentials:', staffError);
        setErrorMessage(
          `Technical Error: Unable to verify administrative status (${staffError.message}). Please try again.`
        );
        setIsSubmitting(false);
        return;
      }

      if (!staffRecord) {
        // Immediate sign out if user possesses customer credentials but no staff role
        await supabase.auth.signOut();
        setErrorMessage(
          'Access Denied: This account is authenticated as a customer but possesses no staff administrative authority.'
        );
        setIsSubmitting(false);
        return;
      }

      if (staffRecord.is_active === false) {
        await supabase.auth.signOut();
        setErrorMessage(
          'Access Denied: This staff account has been deactivated. Please contact an administrator.'
        );
        setIsSubmitting(false);
        return;
      }

      // 3. Successful staff authorization — Route to Cockpit
      router.push('/admin');
      router.refresh();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'An unexpected error occurred during sign-in.';
      setErrorMessage(msg);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBFBF9] flex flex-col justify-center py-12 sm:px-6 lg:px-8">
      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center space-y-3">
        <div className="inline-flex h-12 w-12 items-center justify-center rounded-full bg-[#141413] text-white shadow-xs">
          <ShieldCheck className="h-6 w-6 stroke-[1.75]" />
        </div>
        <div>
          <span className="text-[10px] uppercase tracking-[0.25em] font-semibold text-[#9E8975]">
            Internal Secure Operations
          </span>
          <h1 className="font-serif text-3xl text-[#141413] tracking-tight mt-1">
            Elavin Fashion Hub Admin
          </h1>
          <p className="text-xs text-[#706E6B] mt-1 font-light">
            Authorized luxury house personnel & management console
          </p>
        </div>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md px-4 sm:px-0">
        <div className="bg-white border border-[#E8E5DF] py-8 px-6 sm:px-10 shadow-xs space-y-6">
          {errorMessage && (
            <div className="p-3.5 bg-[#FEF2F2] border border-[#FECACA] flex items-start gap-2.5 text-xs text-[#B91C1C]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="leading-relaxed font-medium">{errorMessage}</div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="staff-email" className="block text-xs font-medium text-[#141413] mb-1">
                Staff Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#9E8975]">
                  <Mail className="h-4 w-4" />
                </div>
                <input
                  id="staff-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="name@elavinfashionhub.com"
                  className="w-full pl-9 pr-3 py-2 text-xs border border-[#E8E5DF] bg-[#FBFBF9] text-[#141413] placeholder-[#9E8975] focus:outline-none focus:border-[#141413] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div>
              <label htmlFor="staff-password" className="block text-xs font-medium text-[#141413] mb-1">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#9E8975]">
                  <Lock className="h-4 w-4" />
                </div>
                <input
                  id="staff-password"
                  type="password"
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isSubmitting}
                  placeholder="••••••••••••"
                  className="w-full pl-9 pr-3 py-2 text-xs border border-[#E8E5DF] bg-[#FBFBF9] text-[#141413] placeholder-[#9E8975] focus:outline-none focus:border-[#141413] focus:bg-white transition-colors"
                />
              </div>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                disabled={isSubmitting}
                rightIcon={isSubmitting ? undefined : <ArrowRight className="h-4 w-4" />}
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2">
                    <Spinner size="sm" />
                    <span>Verifying Credentials...</span>
                  </span>
                ) : (
                  'Sign In to Admin Cockpit'
                )}
              </Button>
            </div>
          </form>

          <div className="border-t border-[#E8E5DF] pt-4 text-center">
            <Link
              href="/"
              className="text-xs text-[#706E6B] hover:text-[#141413] transition-colors font-light"
            >
              &larr; Back to Public Storefront
            </Link>
          </div>
        </div>

        <p className="text-center text-[10px] text-[#9E8975] mt-6 tracking-wider">
          ELAVIN FASHION HUB &copy; {new Date().getFullYear()} &middot; SECURE ENTERPRISE CONSOLE
        </p>
      </div>
    </div>
  );
}
