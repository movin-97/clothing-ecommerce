'use client';

import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { Button } from '@/components/shared';

interface ErrorStateProps {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}

export function ErrorState({
  title = 'Data Retrieval Error',
  message = 'Unable to fetch records from the operational ledger. Please check network connectivity or try again.',
  onRetry,
  className = '',
}: ErrorStateProps) {
  return (
    <div className={`p-6 sm:p-8 border border-[#FECACA] bg-[#FEF2F2] text-center space-y-3 ${className}`}>
      <div className="h-10 w-10 rounded-full bg-white border border-[#FECACA] flex items-center justify-center mx-auto text-[#B91C1C] shadow-2xs">
        <AlertCircle className="h-5 w-5 stroke-[1.75]" />
      </div>

      <div className="space-y-1 max-w-sm mx-auto">
        <h3 className="font-sans text-base text-[#991B1B] font-semibold">{title}</h3>
        <p className="text-xs text-[#7F1D1D] leading-relaxed">{message}</p>
      </div>

      {onRetry && (
        <div className="pt-2">
          <Button
            variant="outline"
            size="sm"
            onClick={onRetry}
            leftIcon={<RefreshCw className="h-3 w-3" />}
          >
            Retry Fetch
          </Button>
        </div>
      )}
    </div>
  );
}
