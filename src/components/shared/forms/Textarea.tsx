import React, { useId } from 'react';
import { cn } from '@/lib/utils';
import { FormField } from './FormField';

export interface TextareaProps
  extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  helperText?: string;
  error?: string;
  optional?: boolean;
}

export const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  (
    {
      label,
      helperText,
      error,
      optional = false,
      required = false,
      id: customId,
      disabled = false,
      rows = 4,
      className,
      ...props
    },
    ref
  ) => {
    const generatedId = useId();
    const textareaId = customId || generatedId;
    const errorId = error ? `${textareaId}-error` : undefined;
    const helperId = helperText ? `${textareaId}-helper` : undefined;

    const describedBy = [errorId, helperId].filter(Boolean).join(' ') || undefined;

    const textareaElement = (
      <textarea
        ref={ref}
        id={textareaId}
        rows={rows}
        disabled={disabled}
        required={required}
        aria-invalid={Boolean(error)}
        aria-describedby={describedBy}
        className={cn(
          'w-full bg-[#FFFFFF] border text-xs sm:text-sm text-[#141413] placeholder:text-[#706E6B]/60 font-sans transition-all duration-150',
          'p-3.5 leading-relaxed',
          error
            ? 'border-[#991B1B] focus-visible:border-[#991B1B] focus-visible:ring-1 focus-visible:ring-[#991B1B]'
            : 'border-[#E8E5DF] hover:border-[#D6CEBE] focus-visible:border-[#141413] focus-visible:ring-1 focus-visible:ring-[#141413]',
          'focus-visible:outline-none',
          'disabled:bg-[#F4F1EA] disabled:border-[#E8E5DF] disabled:text-[#706E6B] disabled:cursor-not-allowed',
          className
        )}
        {...props}
      />
    );

    if (label || helperText || error) {
      return (
        <FormField
          label={label}
          htmlFor={textareaId}
          required={required}
          optional={optional}
          helperText={helperText}
          error={error}
          errorId={errorId}
          helperId={helperId}
        >
          {textareaElement}
        </FormField>
      );
    }

    return textareaElement;
  }
);

Textarea.displayName = 'Textarea';
