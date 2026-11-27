import React from 'react';
import { PackageOpen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Button, type ButtonVariant } from '@/components/shared/forms/Button';

export interface EmptyStateProps extends React.HTMLAttributes<HTMLDivElement> {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionVariant?: ButtonVariant;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  actionVariant = 'primary',
  secondaryActionLabel,
  onSecondaryAction,
  className,
  ...props
}) => {
  return (
    <div
      role="status"
      className={cn(
        'flex flex-col items-center justify-center text-center p-8 sm:p-12 max-w-md mx-auto my-6',
        className
      )}
      {...props}
    >
      <div
        className="mb-4 flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full bg-[#F4F1EA] text-[#9E8975] border border-[#E8E5DF]"
        aria-hidden="true"
      >
        {icon ?? <PackageOpen className="h-6 w-6 sm:h-7 sm:w-7 stroke-[1.25]" />}
      </div>

      <h3 className="font-serif text-lg sm:text-xl font-normal tracking-wide text-[#141413]">
        {title}
      </h3>

      {description && (
        <p className="mt-2 text-xs sm:text-sm font-light leading-relaxed text-[#706E6B]">
          {description}
        </p>
      )}

      {(actionLabel || secondaryActionLabel) && (
        <div className="mt-6 flex flex-col sm:flex-row items-center gap-2.5 w-full sm:w-auto">
          {actionLabel && onAction && (
            <Button
              variant={actionVariant}
              onClick={onAction}
              size="md"
              className="w-full sm:w-auto"
            >
              {actionLabel}
            </Button>
          )}

          {secondaryActionLabel && onSecondaryAction && (
            <Button
              variant="ghost"
              onClick={onSecondaryAction}
              size="md"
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
