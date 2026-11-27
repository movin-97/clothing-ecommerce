import React from 'react';
import { cn } from '@/lib/utils';

export interface LabelProps extends React.LabelHTMLAttributes<HTMLLabelElement> {
  required?: boolean;
  optional?: boolean;
  children: React.ReactNode;
}

export const Label = React.forwardRef<HTMLLabelElement, LabelProps>(
  ({ required = false, optional = false, className, children, ...props }, ref) => {
    return (
      <label
        ref={ref}
        className={cn(
          'inline-flex items-center text-[10px] sm:text-[11px] font-medium tracking-[0.14em] text-[#141413] uppercase select-none',
          className
        )}
        {...props}
      >
        <span>{children}</span>
        {required && (
          <span className="ml-1 text-[#991B1B]" aria-hidden="true">
            *
          </span>
        )}
        {required && <span className="sr-only"> (required)</span>}
        {optional && (
          <span className="ml-1.5 text-[9px] tracking-normal font-light lowercase text-[#706E6B]">
            (optional)
          </span>
        )}
      </label>
    );
  }
);

Label.displayName = 'Label';
