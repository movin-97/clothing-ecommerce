import React from 'react';
import { cn } from '@/lib/utils';

export interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  className?: string;
  animate?: boolean;
}

/**
 * Base generic skeleton container
 */
export const Skeleton: React.FC<SkeletonProps> = ({
  className,
  animate = true,
  ...props
}) => {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'bg-[#EAE5D9] rounded-2xs',
        animate && 'animate-pulse',
        className
      )}
      {...props}
    />
  );
};

export interface SkeletonTextProps extends React.HTMLAttributes<HTMLDivElement> {
  lines?: number;
  gap?: 'sm' | 'md' | 'lg';
  lastLineWidth?: string;
}

/**
 * Composable text lines skeleton
 */
export const SkeletonText: React.FC<SkeletonTextProps> = ({
  lines = 3,
  gap = 'sm',
  lastLineWidth = '70%',
  className,
  ...props
}) => {
  const gapClasses = {
    sm: 'space-y-2',
    md: 'space-y-3',
    lg: 'space-y-4',
  };

  return (
    <div className={cn(gapClasses[gap], className)} aria-hidden="true" {...props}>
      {Array.from({ length: lines }).map((_, idx) => (
        <Skeleton
          key={idx}
          className={cn(
            'h-3.5 sm:h-4 w-full',
            idx === lines - 1 && 'max-w-[var(--last-line-width)]'
          )}
          style={{ '--last-line-width': lastLineWidth } as React.CSSProperties}
        />
      ))}
    </div>
  );
};

export interface SkeletonImageProps extends React.HTMLAttributes<HTMLDivElement> {
  aspectRatio?: 'portrait' | 'square' | 'video' | 'banner';
}

/**
 * Image or visual card skeleton with luxury aspect ratio presets
 */
export const SkeletonImage: React.FC<SkeletonImageProps> = ({
  aspectRatio = 'portrait',
  className,
  ...props
}) => {
  const aspectClasses = {
    portrait: 'aspect-[3/4]',
    square: 'aspect-square',
    video: 'aspect-[16/9]',
    banner: 'aspect-[21/9]',
  };

  return (
    <Skeleton
      className={cn('w-full', aspectClasses[aspectRatio], className)}
      {...props}
    />
  );
};

export interface SkeletonButtonProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

/**
 * Action button skeleton
 */
export const SkeletonButton: React.FC<SkeletonButtonProps> = ({
  size = 'md',
  fullWidth = false,
  className,
  ...props
}) => {
  const sizeClasses = {
    sm: 'h-8 w-24',
    md: 'h-10 w-32',
    lg: 'h-12 w-44',
  };

  return (
    <Skeleton
      className={cn(
        fullWidth ? 'w-full h-10 sm:h-11' : sizeClasses[size],
        className
      )}
      {...props}
    />
  );
};

export interface SkeletonCircleProps extends React.HTMLAttributes<HTMLDivElement> {
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

/**
 * Circular avatar or swatch skeleton
 */
export const SkeletonCircle: React.FC<SkeletonCircleProps> = ({
  size = 'md',
  className,
  ...props
}) => {
  const sizeClasses = {
    sm: 'h-6 w-6',
    md: 'h-9 w-9',
    lg: 'h-12 w-12',
    xl: 'h-16 w-16',
  };

  return (
    <Skeleton
      className={cn('rounded-full shrink-0', sizeClasses[size], className)}
      {...props}
    />
  );
};
