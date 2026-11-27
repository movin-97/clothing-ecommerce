import React from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SuccessMessageProps extends React.HTMLAttributes<HTMLDivElement> {
  title: string;
  description?: string;
  action?: React.ReactNode;
  onDismiss?: () => void;
  variant?: 'banner' | 'card';
}

export const SuccessMessage: React.FC<SuccessMessageProps> = ({
  title,
  description,
  action,
  onDismiss,
  variant = 'card',
  className,
  ...props
}) => {
  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'relative flex items-start gap-3 border transition-all duration-200',
        'border-[#A7F3D0] bg-[#ECFDF5]/80 text-[#065F46]',
        variant === 'card' ? 'p-4 sm:p-5 rounded-xs' : 'p-3 sm:p-4 w-full',
        className
      )}
      {...props}
    >
      <div className="shrink-0 pt-0.5 text-[#047857]" aria-hidden="true">
        <CheckCircle2 className="h-4 w-4 sm:h-5 sm:w-5 stroke-[1.75]" />
      </div>

      <div className="flex-1 min-w-0">
        <h4 className="text-xs sm:text-sm font-medium tracking-tight text-[#064E3B]">
          {title}
        </h4>
        {description && (
          <p className="mt-1 text-xs font-light text-[#047857] leading-relaxed">
            {description}
          </p>
        )}
        {action && <div className="mt-2.5">{action}</div>}
      </div>

      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss message"
          className="shrink-0 p-1 text-[#047857] hover:text-[#064E3B] transition-colors rounded-xs focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#047857]"
        >
          <X className="h-4 w-4 stroke-[1.5]" />
        </button>
      )}
    </div>
  );
};
