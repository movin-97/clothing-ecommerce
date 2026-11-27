import React from 'react';
import { cn } from '@/lib/utils';

export interface DividerProps extends React.HTMLAttributes<HTMLDivElement> {
  orientation?: 'horizontal' | 'vertical';
  label?: React.ReactNode;
}

export const Divider: React.FC<DividerProps> = ({
  orientation = 'horizontal',
  label,
  className,
  ...props
}) => {
  if (orientation === 'vertical') {
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        className={cn('inline-block h-full min-h-[1em] w-[1px] bg-[#E8E5DF] self-stretch', className)}
        {...props}
      />
    );
  }

  if (label) {
    return (
      <div
        role="separator"
        aria-orientation="horizontal"
        className={cn('relative flex items-center w-full my-4', className)}
        {...props}
      >
        <div className="flex-grow border-t border-[#E8E5DF]" />
        <span className="mx-3 shrink-0 text-[10px] font-medium tracking-[0.18em] uppercase text-[#706E6B] bg-[#FBFBF9] px-2">
          {label}
        </span>
        <div className="flex-grow border-t border-[#E8E5DF]" />
      </div>
    );
  }

  return (
    <hr
      className={cn('w-full border-t border-[#E8E5DF] my-4', className)}
      {...props}
    />
  );
};
