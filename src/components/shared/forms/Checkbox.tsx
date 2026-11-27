import React, { useId } from 'react';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FormError } from './FormError';

export interface CheckboxProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: React.ReactNode;
  helperText?: string;
  error?: string;
}

export const Checkbox = React.forwardRef<HTMLInputElement, CheckboxProps>(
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
    const checkboxId = customId || generatedId;
    const errorId = error ? `${checkboxId}-error` : undefined;
    const helperId = helperText ? `${checkboxId}-helper` : undefined;

    const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

    return (
      <div className={cn('flex flex-col', className)}>
        <label
          htmlFor={checkboxId}
          className={cn(
            'group relative flex items-start gap-2.5 select-none cursor-pointer',
            disabled && 'cursor-not-allowed opacity-60'
          )}
        >
          <div className="relative flex items-center justify-center pt-0.5">
            <input
              ref={ref}
              type="checkbox"
              id={checkboxId}
              disabled={disabled}
              checked={checked}
              defaultChecked={defaultChecked}
              aria-invalid={Boolean(error)}
              aria-describedby={describedBy}
              className="peer sr-only"
              {...props}
            />

            {/* Custom Checkbox Box */}
            <div
              className={cn(
                'flex h-4 w-4 items-center justify-center border transition-all duration-150',
                'border-[#E8E5DF] bg-[#FFFFFF]',
                'peer-focus-visible:ring-2 peer-focus-visible:ring-[#141413] peer-focus-visible:outline-none',
                'peer-checked:bg-[#141413] peer-checked:border-[#141413] peer-checked:text-white peer-checked:[&>svg]:opacity-100',
                'group-hover:border-[#141413]',
                checked && 'bg-[#141413] border-[#141413] text-white',
                error && 'border-[#991B1B] peer-focus-visible:ring-[#991B1B]',
                disabled && 'peer-checked:bg-[#706E6B] peer-checked:border-[#706E6B] opacity-60'
              )}
              aria-hidden="true"
            >
              <Check
                className={cn(
                  'h-3 w-3 stroke-[2.5] text-white transition-opacity duration-150',
                  checked ? 'opacity-100' : 'opacity-0'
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

Checkbox.displayName = 'Checkbox';
