import React, { useId } from 'react';
import { cn } from '@/lib/utils';
import { FormError } from './FormError';

export interface RadioProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: React.ReactNode;
  helperText?: string;
  error?: string;
}

export const Radio = React.forwardRef<HTMLInputElement, RadioProps>(
  (
    {
      label,
      helperText,
      error,
      id: customId,
      disabled = false,
      className,
      checked,
      defaultChecked,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const radioId = customId || generatedId;
    const errorId = error ? `${radioId}-error` : undefined;
    const helperId = helperText ? `${radioId}-helper` : undefined;

    const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

    return (
      <div className={cn('flex flex-col', className)}>
        <label
          htmlFor={radioId}
          className={cn(
            'group relative flex items-start gap-2.5 select-none cursor-pointer',
            disabled && 'cursor-not-allowed opacity-60'
          )}
        >
          <div className="relative flex items-center justify-center pt-0.5">
            <input
              ref={ref}
              type="radio"
              id={radioId}
              disabled={disabled}
              checked={checked}
              defaultChecked={defaultChecked}
              aria-describedby={describedBy}
              className="peer sr-only"
              {...props}
            />

            {/* Custom Radio Circle */}
            <div
              className={cn(
                'flex h-4 w-4 items-center justify-center rounded-full border transition-all duration-150',
                'border-[#E8E5DF] bg-[#FFFFFF]',
                'peer-focus-visible:ring-2 peer-focus-visible:ring-[#141413] peer-focus-visible:outline-none',
                'peer-checked:border-[#141413] peer-checked:[&>span]:scale-100 peer-checked:[&>span]:opacity-100',
                'group-hover:border-[#141413]',
                checked && 'border-[#141413]',
                error && 'border-[#991B1B] peer-focus-visible:ring-[#991B1B]',
                disabled && 'peer-checked:border-[#706E6B] opacity-60'
              )}
              aria-hidden="true"
            >
              <span
                className={cn(
                  'h-2 w-2 rounded-full bg-[#141413] transition-all duration-150',
                  checked ? 'opacity-100 scale-100' : 'opacity-0 scale-0',
                  disabled && 'bg-[#706E6B]'
                )}
              />
            </div>
          </div>

          {label && (
            <div className="flex flex-col">
              <span className="text-xs sm:text-sm font-light text-[#141413] leading-snug">
                {label}
              </span>
              {helperText && !error && (
                <span
                  id={helperId}
                  className="mt-0.5 text-[11px] font-light text-[#706E6B]"
                >
                  {helperText}
                </span>
              )}
            </div>
          )}
        </label>

        {error && <FormError error={error} id={errorId} className="ml-6" />}
      </div>
    );
  }
);

Radio.displayName = 'Radio';
