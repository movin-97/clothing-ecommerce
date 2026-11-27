'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight, Home } from 'lucide-react';

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

interface AdminBreadcrumbsProps {
  items: BreadcrumbItem[];
  className?: string;
}

export function AdminBreadcrumbs({ items, className = '' }: AdminBreadcrumbsProps) {
  return (
    <nav aria-label="Admin Breadcrumb" className={`flex items-center text-xs text-[#706E6B] ${className}`}>
      <Link
        href="/admin"
        className="flex items-center gap-1 hover:text-[#141413] transition-colors"
        title="Admin Overview"
      >
        <Home className="h-3.5 w-3.5 stroke-[1.5]" />
        <span>Cockpit</span>
      </Link>

      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <React.Fragment key={`${item.label}-${idx}`}>
            <ChevronRight className="h-3 w-3 text-[#9E8975] mx-1.5 shrink-0" />
            {isLast || !item.href ? (
              <span className="font-medium text-[#141413] truncate max-w-[200px] sm:max-w-xs" aria-current="page">
                {item.label}
              </span>
            ) : (
              <Link href={item.href} className="hover:text-[#141413] transition-colors truncate max-w-[150px]">
                {item.label}
              </Link>
            )}
          </React.Fragment>
        );
      })}
    </nav>
  );
}
