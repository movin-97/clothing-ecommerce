import React, { useId } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { FormField } from './FormField';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  helperText?: string;
  error?: string;
  options?: SelectOption[];
  placeholder?: string;
  optional?: boolean;
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      helperText,
      error,
      options,
      placeholder,
      optional = false,
      required = false,
      id: customId,
      disabled = false,
      className,
      children,
      defaultValue,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const selectId = customId || generatedId;
    const errorId = error ? `${selectId}-error` : undefined;
    const helperId = helperText ? `${selectId}-helper` : undefined;

    const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

    const selectElement = (
      <div className="relative flex items-center w-full">
        <select
          ref={ref}
          id={selectId}
          disabled={disabled}
          required={required}
          defaultValue={defaultValue ?? (placeholder ? '' : undefined)}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn(
            'w-full bg-[#FFFFFF] border text-xs sm:text-sm text-[#141413] font-sans transition-all duration-150',
            'h-10 sm:h-11 px-3.5 pr-10 appearance-none cursor-pointer',
            error
              ? 'border-[#991B1B] focus-visible:border-[#991B1B] focus-visible:ring-1 focus-visible:ring-[#991B1B]'
              : 'border-[#E8E5DF] hover:border-[#D6CEBE] focus-visible:border-[#141413] focus-visible:ring-1 focus-visible:ring-[#141413]',
            'focus-visible:outline-none',
            'disabled:bg-[#F4F1EA] disabled:border-[#E8E5DF] disabled:text-[#706E6B] disabled:cursor-not-allowed',
            className
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}

          {options
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value} disabled={opt.disabled}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>

        <div
          className="pointer-events-none absolute right-3.5 flex items-center justify-center text-[#706E6B]"
          aria-hidden="true"
        >
          <ChevronDown className="h-4 w-4 stroke-[1.5]" />
        </div>
      </div>
    );

    if (label || helperText || error) {
      return (
        <FormField
          label={label}
          htmlFor={selectId}
          required={required}
          optional={optional}
          helperText={helperText}
          error={error}
          errorId={errorId}
          helperId={helperId}
        >
          {selectElement}
        </FormField>
      );
    }

    return selectElement;
  }
);

Select.displayName = 'Select';
