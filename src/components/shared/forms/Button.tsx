import React from 'react';
import { cn } from '@/lib/utils';
import { Spinner } from '@/components/shared/feedback/Spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'icon';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  loadingText?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
  mobileFullWidth?: boolean;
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
  sm: 'min-h-[var(--btn-h-sm)] px-[var(--btn-px-sm)] py-1.5 text-[length:var(--btn-text-sm)] tracking-[0.12em] sm:tracking-[0.15em] uppercase gap-1.5',
  md: 'min-h-[var(--btn-h-md)] px-[var(--btn-px-md)] py-2 text-[length:var(--btn-text-md)] tracking-[0.14em] sm:tracking-[0.16em] uppercase gap-2',
  lg: 'min-h-[var(--btn-h-lg)] px-[var(--btn-px-lg)] py-2.5 text-[length:var(--btn-text-lg)] tracking-[0.14em] sm:tracking-[0.18em] uppercase gap-2',
  icon: 'h-11 w-11 p-0 shrink-0',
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
      mobileFullWidth = false,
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
          'inline-flex items-center justify-center max-w-full font-medium font-sans text-center leading-tight transition-all duration-200 select-none cursor-pointer rounded-[var(--btn-radius)]',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2',
          'disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none',
          variantClasses[variant],
          sizeClasses[size],
          fullWidth && 'w-full',
          mobileFullWidth && !fullWidth && 'w-full sm:w-auto',
          className
        )}
        {...props}
      >
        {isLoading ? (
          <>
            <span className="shrink-0 inline-flex items-center justify-center" aria-hidden="true">
              <Spinner
                size={size === 'sm' ? 'xs' : size === 'lg' ? 'md' : 'sm'}
                variant={variant === 'primary' || variant === 'destructive' ? 'white' : 'charcoal'}
              />
            </span>
            <span className="inline-flex items-center min-w-0 truncate">{loadingText || children}</span>
          </>
        ) : (
          <>
            {leftIcon && (
              <span className="shrink-0 inline-flex items-center justify-center" aria-hidden="true">
                {leftIcon}
              </span>
            )}
            {children && (
              <span className="inline-flex items-center min-w-0">{children}</span>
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
