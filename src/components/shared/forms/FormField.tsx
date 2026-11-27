import React from 'react';
import { cn } from '@/lib/utils';
import { Label } from './Label';
import { FormError } from './FormError';

export interface FormFieldProps {
  label?: string;
  htmlFor?: string;
  required?: boolean;
  optional?: boolean;
  helperText?: string;
  error?: string;
  helperId?: string;
  errorId?: string;
  children: React.ReactNode;
  className?: string;
}

export const FormField: React.FC<FormFieldProps> = ({
  label,
  htmlFor,
  required = false,
  optional = false,
  helperText,
  error,
  helperId,
  errorId,
  children,
  className,
}) => {
  return (
    <div className={cn('flex flex-col w-full', className)}>
      {label && (
        <div className="mb-1.5 flex items-center justify-between">
          <Label htmlFor={htmlFor} required={required} optional={optional}>
            {label}
          </Label>
        </div>
      )}

      {children}

      {error ? (
        <FormError error={error} id={errorId} />
      ) : helperText ? (
        <p
          id={helperId}
          className="mt-1.5 text-[11px] font-light text-[#706E6B] leading-normal"
        >
          {helperText}
        </p>
      ) : null}
    </div>
  );
};
