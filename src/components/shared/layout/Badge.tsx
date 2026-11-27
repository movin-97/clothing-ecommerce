import React from 'react';
import { cn } from '@/lib/utils';

export type BadgeVariant =
  | 'default'
  | 'secondary'
  | 'accent'
  | 'success'
  | 'warning'
  | 'destructive'
  | 'outline';

export type BadgeSize = 'sm' | 'md';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
}

const variantClasses: Record<BadgeVariant, string> = {
  default: 'bg-[#141413] text-[#FBFBF9] border-transparent',
  secondary: 'bg-[#F4F1EA] text-[#141413] border-[#E8E5DF]',
  accent: 'bg-[#9E8975] text-white border-transparent',
  success: 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]',
  warning: 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A]',
  destructive: 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]',
  outline: 'bg-transparent text-[#141413] border-[#141413]',
};

const sizeClasses: Record<BadgeSize, string> = {
  sm: 'px-2 py-0.5 text-[8px] sm:text-[9px] tracking-[0.16em]',
  md: 'px-2.5 py-1 text-[9px] sm:text-[10px] tracking-[0.18em]',
};

export const Badge: React.FC<BadgeProps> = ({
  variant = 'default',
  size = 'md',
  className,
  children,
  ...props
}) => {
  return (
    <span
      className={cn(
        'inline-flex items-center justify-center font-medium font-sans uppercase border select-none leading-none',
        variantClasses[variant],
        sizeClasses[size],
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
};
