import React from 'react';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface FormErrorProps extends React.HTMLAttributes<HTMLParagraphElement> {
  error?: string | null;
  id?: string;
}

export const FormError: React.FC<FormErrorProps> = ({
  error,
  id,
  className,
  ...props
}) => {
  if (!error) return null;

  return (
    <p
      id={id}
      role="alert"
      aria-live="polite"
      className={cn(
        'mt-1.5 flex items-center gap-1.5 text-[11px] font-normal text-[#991B1B] leading-tight',
        className
      )}
      {...props}
    >
      <AlertCircle className="h-3.5 w-3.5 shrink-0 stroke-[1.75]" aria-hidden="true" />
      <span>{error}</span>
    </p>
  );
};
