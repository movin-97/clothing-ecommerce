import React from 'react';
import { cn } from '@/lib/utils';

export interface SpinnerProps extends React.SVGAttributes<SVGSVGElement> {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  variant?: 'charcoal' | 'taupe' | 'white' | 'current';
  label?: string;
}

const sizeClasses: Record<NonNullable<SpinnerProps['size']>, string> = {
  xs: 'h-3 w-3',
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-7 w-7',
};

const variantClasses: Record<NonNullable<SpinnerProps['variant']>, string> = {
  charcoal: 'text-[#141413]',
  taupe: 'text-[#9E8975]',
  white: 'text-white',
  current: 'text-current',
};

export const Spinner: React.FC<SpinnerProps> = ({
  size = 'md',
  variant = 'current',
  className,
  label = 'Loading...',
  ...props
}) => {
  return (
    <span className="inline-flex items-center justify-center" role="status">
      <svg
        className={cn(
          'animate-spin',
          sizeClasses[size],
          variantClasses[variant],
          className
        )}
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        aria-hidden="true"
        {...props}
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="3"
        />
        <path
          className="opacity-90"
          fill="currentColor"
          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
        />
      </svg>
      <span className="sr-only">{label}</span>
    </span>
  );
};
