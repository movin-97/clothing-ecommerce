'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Branded Maintenance Page Interactive View
// Displays configured brand logo, name, public support email (mailto:),
// and a real fail-closed Try Again check against Supabase store_settings.
// ==============================================================================

import React, { useState, useRef, useCallback } from 'react';
import { RefreshCw, Mail, AlertCircle, Clock } from 'lucide-react';

interface MaintenanceClientViewProps {
  storeName: string;
  logoUrl: string;
  supportEmail: string;
}

type StatusFeedback =
  | { kind: 'still-maintenance'; message: string }
  | { kind: 'error'; message: string }
  | { kind: 'online'; message: string }
  | null;

const CHECK_TIMEOUT_MS = 10_000;

export function MaintenanceClientView({
  storeName,
  logoUrl,
  supportEmail,
}: MaintenanceClientViewProps) {
  const [failedLogoUrl, setFailedLogoUrl] = useState<string | null>(null);
  const [isChecking, setIsChecking] = useState(false);
  const [feedback, setFeedback] = useState<StatusFeedback>(null);
  const inFlightRef = useRef(false);

  const safeStoreName = storeName.trim();
  const cleanEmail = supportEmail.trim();
  const cleanLogo = logoUrl.trim();
  const hasLogo = Boolean(cleanLogo) && failedLogoUrl !== cleanLogo;

  const handleTryAgain = useCallback(async () => {
    // Prevent concurrent checks from rapid clicks
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    setIsChecking(true);
    setFeedback(null);

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
      setFeedback({
        kind: 'error',
        message: 'Unable to verify store status right now. Please try again shortly.',
      });
      setIsChecking(false);
      inFlightRef.current = false;
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), CHECK_TIMEOUT_MS);

    try {
      const endpoint = `${supabaseUrl}/rest/v1/store_settings?select=maintenanceMode:value->maintenanceMode&key=eq.general`;
      const res = await fetch(endpoint, {
        method: 'GET',
        headers: {
          apikey: supabaseAnonKey,
          Authorization: `Bearer ${supabaseAnonKey}`,
          'Cache-Control': 'no-cache',
          Pragma: 'no-cache',
        },
        cache: 'no-store',
        signal: controller.signal,
      });

      if (!res.ok) {
        throw new Error(`Status check returned HTTP ${res.status}`);
      }

      const rows = (await res.json()) as Array<{ maintenanceMode?: unknown }>;
      if (!Array.isArray(rows) || rows.length === 0 || typeof rows[0]?.maintenanceMode !== 'boolean') {
        throw new Error('Unexpected maintenance status payload');
      }

      const isMaintenanceOn = rows[0].maintenanceMode;

      // Fail-closed: only strictly boolean `false` navigates to the storefront homepage
      if (isMaintenanceOn === false) {
        setFeedback({
          kind: 'online',
          message: 'We are back online! Redirecting you to the storefront...',
        });
        // Full navigation guarantees fresh SSR HTML through src/proxy.ts
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign('/');
        return;
      }

      setFeedback({
        kind: 'still-maintenance',
        message: 'Our store is still under maintenance. Please check again shortly.',
      });
    } catch {
      // Fail-closed on network/timeout/parse failure
      setFeedback({
        kind: 'error',
        message: 'Could not check store status. Please check your connection and try again.',
      });
    } finally {
      window.clearTimeout(timer);
      setIsChecking(false);
      inFlightRef.current = false;
    }
  }, []);

  return (
    <main className="min-h-screen bg-[#FBFBF9] text-[#141413] flex items-center justify-center px-4 py-12 sm:px-6 sm:py-16">
      <section
        aria-labelledby="maintenance-heading"
        className="w-full max-w-lg border border-[#E8E5DF] bg-white px-6 py-10 sm:px-12 sm:py-14 text-center shadow-xs"
      >
        {/* 1. Brand Logo (omitted cleanly when unconfigured or failed — no fake monogram) */}
        {hasLogo && (
          <div className="mb-5 flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              key={cleanLogo}
              src={cleanLogo}
              alt={safeStoreName ? `${safeStoreName} logo` : 'Store logo'}
              onError={() => setFailedLogoUrl(cleanLogo)}
              className="h-20 sm:h-24 w-auto max-w-[280px] object-contain object-center"
            />
          </div>
        )}

        {/* 2. Brand Name (omitted cleanly when cleared in General Settings) */}
        {safeStoreName && (
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-[#9E8975] mb-4">
            {safeStoreName}
          </p>
        )}

        {/* 3. Under Maintenance Badge */}
        <div className="inline-flex items-center gap-1.5 border border-[#E8E5DF] bg-[#F4F1EA] px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#141413] mb-6">
          <Clock className="h-3 w-3 text-[#9E8975]" aria-hidden="true" />
          <span>Under Maintenance</span>
        </div>

        {/* 4. Main Heading */}
        <h1
          id="maintenance-heading"
          className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[#141413] mb-4"
        >
          We&apos;ll Be Back Soon!
        </h1>

        <div className="w-12 h-px bg-[#E8E5DF] mx-auto mb-5" aria-hidden="true" />

        {/* 5. Maintenance Explanation */}
        <p className="text-sm text-[#55534E] leading-relaxed max-w-md mx-auto mb-8">
          We&apos;re currently making improvements to give you a better shopping experience.
          Our store will be back online soon.
        </p>

        {/* 6. Contact Support Section */}
        {cleanEmail && (
          <div className="border-t border-b border-[#E8E5DF] py-5 mb-8 space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#141413]">
              Need assistance?
            </p>
            <p className="text-xs text-[#706E6B]">
              If you&apos;re facing any issues, please contact us:
            </p>
            <a
              href={`mailto:${cleanEmail}`}
              className="inline-flex items-center justify-center gap-2 text-sm font-medium text-[#141413] underline underline-offset-4 decoration-[#9E8975] hover:text-[#9E8975] transition-colors break-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2 rounded-xs px-1"
            >
              <Mail className="h-4 w-4 shrink-0 text-[#9E8975]" aria-hidden="true" />
              <span>{cleanEmail}</span>
            </a>
          </div>
        )}

        {/* 7. Try Again Button */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleTryAgain}
            disabled={isChecking}
            aria-busy={isChecking}
            className="inline-flex min-h-[44px] w-full sm:w-auto min-w-[180px] items-center justify-center gap-2 bg-[#141413] px-7 py-3 text-xs font-semibold uppercase tracking-[0.16em] text-[#FBFBF9] transition-colors hover:bg-[#2E2C29] disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2"
          >
            <RefreshCw
              className={`h-4 w-4 ${isChecking ? 'motion-safe:animate-spin' : ''}`}
              aria-hidden="true"
            />
            <span>{isChecking ? 'Checking...' : 'Try Again'}</span>
          </button>

          {/* Status Feedback */}
          <div role="status" aria-live="polite" className="min-h-[20px]">
            {feedback && (
              <p
                className={`inline-flex items-center justify-center gap-1.5 text-xs leading-relaxed ${
                  feedback.kind === 'error'
                    ? 'text-[#B91C1C]'
                    : feedback.kind === 'online'
                      ? 'text-[#047857]'
                      : 'text-[#706E6B]'
                }`}
              >
                {feedback.kind === 'error' && (
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                )}
                <span>{feedback.message}</span>
              </p>
            )}
          </div>
        </div>

        {/* 8. Footer Message */}
        <p className="mt-8 text-[11px] text-[#8C8881] tracking-wide">
          Thank you for your patience.
        </p>
      </section>
    </main>
  );
}
