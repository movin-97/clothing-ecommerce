'use client';

import React from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';

interface InlineAlertProps {
  variant?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function InlineAlert({
  variant = 'info',
  title,
  children,
  className = '',
}: InlineAlertProps) {
  const styles = {
    info: 'bg-[#F4F1EA] border-[#E8E5DF] text-[#141413]',
    success: 'bg-[#ECFDF5] border-[#A7F3D0] text-[#065F46]',
    warning: 'bg-[#FEFCE8] border-[#FEF08A] text-[#854D0E]',
    error: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
  };

  const icons = {
    info: <Info className="h-4 w-4 text-[#9E8975] shrink-0 mt-0.5" />,
    success: <CheckCircle2 className="h-4 w-4 text-[#059669] shrink-0 mt-0.5" />,
    warning: <AlertTriangle className="h-4 w-4 text-[#D97706] shrink-0 mt-0.5" />,
    error: <AlertCircle className="h-4 w-4 text-[#DC2626] shrink-0 mt-0.5" />,
  };

  return (
    <div className={`p-3.5 border flex items-start gap-2.5 text-xs leading-relaxed ${styles[variant]} ${className}`}>
      {icons[variant]}
      <div className="space-y-0.5 flex-1">
        {title && <p className="font-semibold">{title}</p>}
        <div>{children}</div>
      </div>
    </div>
  );
}
