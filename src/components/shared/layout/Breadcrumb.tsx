import React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface BreadcrumbProps extends React.HTMLAttributes<HTMLElement> {
  items: BreadcrumbItem[];
  separator?: React.ReactNode;
}

export const Breadcrumb: React.FC<BreadcrumbProps> = ({
  items,
  separator,
  className,
  ...props
}) => {
  if (items.length === 0) return null;

  const defaultSeparator = (
    <ChevronRight className="h-3 w-3 text-[#706E6B]/60 stroke-[1.5] shrink-0" aria-hidden="true" />
  );

  return (
    <nav
      aria-label="Breadcrumb"
      className={cn('flex items-center text-[10px] sm:text-[11px] font-sans tracking-[0.14em] uppercase', className)}
      {...props}
    >
      <ol className="flex items-center flex-wrap gap-1.5 sm:gap-2">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;

          return (
            <li key={index} className="flex items-center gap-1.5 sm:gap-2">
              {item.href && !isLast ? (
                <Link
                  href={item.href}
                  className="font-light text-[#706E6B] hover:text-[#141413] transition-colors focus-visible:outline-none focus-visible:underline"
                >
                  {item.label}
                </Link>
              ) : (
                <span
                  className="font-medium text-[#141413]"
                  aria-current={isLast ? 'page' : undefined}
                >
                  {item.label}
                </span>
              )}

              {!isLast && (
                <span className="flex items-center" aria-hidden="true">
                  {separator ?? defaultSeparator}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
};
