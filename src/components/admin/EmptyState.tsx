'use client';

import React from 'react';
import { PackageOpen } from 'lucide-react';
import { Button } from '@/components/shared';

interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  className = '',
}: EmptyStateProps) {
  return (
    <div className={`p-8 sm:p-12 border border-[#E8E5DF] bg-[#FBFBF9] text-center space-y-4 ${className}`}>
      <div className="h-12 w-12 rounded-full bg-white border border-[#E8E5DF] flex items-center justify-center mx-auto text-[#9E8975] shadow-2xs">
        {icon || <PackageOpen className="h-6 w-6 stroke-[1.5]" />}
      </div>

      <div className="space-y-1.5 max-w-sm mx-auto">
        <h3 className="font-sans text-base text-[#141413] font-semibold">{title}</h3>
        <p className="text-xs text-[#706E6B] font-light leading-relaxed">{description}</p>
      </div>

      {actionLabel && onAction && (
        <div className="pt-2">
          <Button variant="primary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
}
