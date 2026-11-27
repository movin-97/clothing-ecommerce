import React, { useId } from 'react';
import { cn } from '@/lib/utils';
import { FormField } from './FormField';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  optional?: boolean;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      helperText,
      error,
      leftIcon,
      rightIcon,
      optional = false,
      required = false,
      id: customId,
      disabled = false,
      className,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = customId || generatedId;
    const errorId = error ? `${inputId}-error` : undefined;
    const helperId = helperText ? `${inputId}-helper` : undefined;

    const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

    const inputElement = (
      <div className="relative flex items-center w-full">
        {leftIcon && (
          <div
            className="pointer-events-none absolute left-3.5 flex items-center justify-center text-[#706E6B]"
            aria-hidden="true"
          >
            {leftIcon}
          </div>
        )}

        <input
          ref={ref}
          id={inputId}
          disabled={disabled}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          className={cn(
            'w-full bg-[#FFFFFF] border text-xs sm:text-sm text-[#141413] placeholder:text-[#706E6B]/60 font-sans transition-all duration-150',
            'h-10 sm:h-11 px-3.5',
            leftIcon ? 'pl-10' : 'pl-3.5',
            rightIcon ? 'pr-10' : 'pr-3.5',
            error
              ? 'border-[#991B1B] focus-visible:border-[#991B1B] focus-visible:ring-1 focus-visible:ring-[#991B1B]'
              : 'border-[#E8E5DF] hover:border-[#D6CEBE] focus-visible:border-[#141413] focus-visible:ring-1 focus-visible:ring-[#141413]',
            'focus-visible:outline-none',
            'disabled:bg-[#F4F1EA] disabled:border-[#E8E5DF] disabled:text-[#706E6B] disabled:cursor-not-allowed',
            className
          )}
          {...props}
          {...(props.defaultValue !== undefined ? {} : { value: props.value ?? '' })}
        />

        {rightIcon && (
          <div
            className="absolute right-3.5 flex items-center justify-center text-[#706E6B]"
            aria-hidden="true"
          >
            {rightIcon}
          </div>
        )}
      </div>
    );

    if (label || helperText || error) {
      return (
        <FormField
          label={label}
          htmlFor={inputId}
          required={required}
          optional={optional}
          helperText={helperText}
          error={error}
          errorId={errorId}
          helperId={helperId}
        >
          {inputElement}
        </FormField>
      );
    }

    return inputElement;
  }
);

Input.displayName = 'Input';
