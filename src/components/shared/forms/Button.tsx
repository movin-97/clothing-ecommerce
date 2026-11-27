import React from 'react';
import { cn } from '@/lib/utils';
import { Spinner } from '@/components/shared/feedback/Spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  loadingText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-[#141413] text-[#FBFBF9] border border-[#141413] hover:bg-[#2B2927] hover:border-[#2B2927] active:bg-black active:border-black shadow-2xs',
  secondary:
    'bg-[#F4F1EA] text-[#141413] border border-[#E8E5DF] hover:bg-[#EAE5D9] hover:border-[#D6CEBE] active:bg-[#E0DACB]',
  outline:
    'bg-transparent text-[#141413] border border-[#141413] hover:bg-[#141413] hover:text-[#FBFBF9] active:bg-[#2B2927] active:border-[#2B2927]',
  ghost:
    'bg-transparent text-[#141413] border border-transparent hover:bg-[#F4F1EA] hover:text-[#141413] active:bg-[#EAE5D9]',
  destructive:
    'bg-[#991B1B] text-white border border-[#991B1B] hover:bg-[#7F1D1D] hover:border-[#7F1D1D] active:bg-[#681515] shadow-2xs',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3.5 text-[10px] tracking-[0.16em] uppercase gap-1.5 min-h-[32px]',
  md: 'h-10 px-5 text-xs tracking-[0.18em] uppercase gap-2 min-h-[40px]',
  lg: 'h-12 px-6 sm:px-7 text-xs sm:text-sm tracking-[0.2em] uppercase gap-2.5 min-h-[48px]',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = 'primary',
      size = 'md',
      isLoading = false,
      loadingText,
      leftIcon,
      rightIcon,
      fullWidth = false,
      disabled = false,
      type = 'button',
      className,
      children,
      ...props
    },
    ref
  ) => {
    const isButtonDisabled = disabled || isLoading;

    return (
      <button
        ref={ref}
        type={type}
        disabled={isButtonDisabled}
        aria-busy={isLoading}
        className={cn(
          'inline-flex items-center justify-center font-medium font-sans whitespace-nowrap transition-all duration-200 select-none',
          'focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#141413] focus-visible:ring-offset-2',
          'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none',
          variantClasses[variant],
          sizeClasses[size],
          fullWidth && 'w-full',
          className
        )}
        {...props}
      >
        {isLoading ? (
          <>
            <span className="shrink-0 inline-flex items-center justify-center mr-1.5" aria-hidden="true">
              <Spinner
                size={size === 'sm' ? 'xs' : size === 'lg' ? 'md' : 'sm'}
                variant={variant === 'primary' || variant === 'destructive' ? 'white' : 'charcoal'}
              />
            </span>
            <span className="inline-flex items-center whitespace-nowrap">{loadingText || children}</span>
          </>
        ) : (
          <>
            {leftIcon && (
              <span className="shrink-0 inline-flex items-center justify-center" aria-hidden="true">
                {leftIcon}
              </span>
            )}
            {children && (
              <span className="inline-flex items-center whitespace-nowrap">{children}</span>
            )}
            {rightIcon && (
              <span className="shrink-0 inline-flex items-center justify-center" aria-hidden="true">
                {rightIcon}
              </span>
            )}
          </>
        )}
      </button>
    );
  }
);

Button.displayName = 'Button';
