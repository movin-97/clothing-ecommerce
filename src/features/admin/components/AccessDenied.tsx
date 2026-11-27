'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Admin Access Denied View
// ==============================================================================

import React from 'react';
import Link from 'next/link';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/shared';

interface AccessDeniedProps {
  requiredPermission?: string;
  title?: string;
  message?: string;
}

export function AccessDenied({
  requiredPermission,
  title = 'Administrative Authorization Required',
  message = 'Your staff role does not possess the operational credentials required to access this resource.',
}: AccessDeniedProps) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center p-6">
      <div className="max-w-md w-full border border-[#E8E5DF] bg-white p-8 text-center space-y-5 shadow-xs">
        <div className="h-14 w-14 rounded-full bg-[#FEF2F2] border border-[#FECACA] flex items-center justify-center mx-auto text-[#B91C1C]">
          <ShieldAlert className="h-7 w-7 stroke-[1.75]" />
        </div>

        <div className="space-y-2">
          <span className="text-[10px] uppercase tracking-[0.2em] font-semibold text-[#9E8975]">
            Access Denied
          </span>
          <h2 className="font-serif text-2xl text-[#141413]">{title}</h2>
          <p className="text-xs text-[#706E6B] leading-relaxed">{message}</p>
          {requiredPermission && (
            <p className="text-[11px] font-mono text-[#9E8975] pt-1">
              Required Permission: <span className="text-[#141413]">{requiredPermission}</span>
            </p>
          )}
        </div>

        <div className="pt-2 flex items-center justify-center gap-3">
          <Link href="/admin">
            <Button
              variant="primary"
              size="sm"
              leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
            >
              Return to Cockpit
            </Button>
          </Link>
        </div>
      </div>
    </div>
  );
}
