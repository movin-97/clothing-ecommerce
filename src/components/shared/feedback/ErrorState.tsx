import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/shared/forms/Button';

export interface ErrorStateProps extends React.HTMLAttributes<HTMLDivElement> {
  title?: string;
  description?: string;
  onRetry?: () => void;
  retryLabel?: string;
  isRetrying?: boolean;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  icon?: React.ReactNode;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
  title = 'Something went wrong',
  description = 'We encountered an unexpected difficulty loading this section. Please try again or contact concierge if the issue persists.',
  onRetry,
  retryLabel = 'Try Again',
  isRetrying = false,
  secondaryActionLabel,
  onSecondaryAction,
  icon,
  className,
  ...props
}) => {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center text-center p-8 sm:p-12 max-w-md mx-auto my-6 border border-[#FECACA] bg-[#FEF2F2]/60 rounded-xs',
        className
      )}
      {...props}
    >
      <div
        className="mb-4 flex h-12 w-12 sm:h-14 sm:w-14 items-center justify-center rounded-full bg-[#FEE2E2] text-[#991B1B] border border-[#FECACA]"
        aria-hidden="true"
      >
        {icon ?? <AlertTriangle className="h-6 w-6 stroke-[1.5]" />}
      </div>

      <h3 className="font-serif text-lg sm:text-xl font-normal tracking-wide text-[#141413]">
        {title}
      </h3>

      {description && (
        <p className="mt-2 text-xs sm:text-sm font-light leading-relaxed text-[#706E6B]">
          {description}
        </p>
      )}

      {(onRetry || onSecondaryAction) && (
        <div className="mt-6 flex flex-col sm:flex-row items-center gap-2.5 w-full sm:w-auto">
          {onRetry && (
            <Button
              variant="primary"
              size="md"
              onClick={onRetry}
              isLoading={isRetrying}
              loadingText="Retrying..."
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              className="w-full sm:w-auto"
            >
              {retryLabel}
            </Button>
          )}

          {secondaryActionLabel && onSecondaryAction && (
            <Button
              variant="outline"
              size="md"
              onClick={onSecondaryAction}
              className="w-full sm:w-auto"
            >
              {secondaryActionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
};
