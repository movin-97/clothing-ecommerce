import React from 'react';
import { Skeleton } from '@/components/shared';

export function ProductCardSkeleton() {
  return (
    <div className="flex flex-col space-y-3">
      {/* 3:4 aspect ratio image placeholder */}
      <Skeleton className="aspect-[3/4] w-full bg-[#E8E5DF]/70" />
      <div className="space-y-1.5 pt-1">
        <div className="flex items-center justify-between">
          <Skeleton className="h-3 w-16 bg-[#E8E5DF]/60" />
          <Skeleton className="h-2.5 w-8 rounded-full bg-[#E8E5DF]/50" />
        </div>
        <Skeleton className="h-4 w-3/4 bg-[#E8E5DF]/80" />
        <Skeleton className="h-3.5 w-20 bg-[#E8E5DF]/70" />
      </div>
    </div>
  );
}

export function ProductGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="grid grid-cols-2 gap-x-3 gap-y-8 sm:gap-x-6 sm:gap-y-10 md:grid-cols-3 lg:grid-cols-4">
      {Array.from({ length: count }).map((_, i) => (
        <ProductCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function FilterSidebarSkeleton() {
  return (
    <div className="space-y-8 p-4">
      <div className="space-y-3">
        <Skeleton className="h-4 w-24 bg-[#E8E5DF]" />
        <div className="space-y-2">
          <Skeleton className="h-4 w-full bg-[#E8E5DF]/60" />
          <Skeleton className="h-4 w-4/5 bg-[#E8E5DF]/60" />
          <Skeleton className="h-4 w-3/4 bg-[#E8E5DF]/60" />
          <Skeleton className="h-4 w-2/3 bg-[#E8E5DF]/60" />
        </div>
      </div>
      <div className="space-y-3">
        <Skeleton className="h-4 w-20 bg-[#E8E5DF]" />
        <div className="flex gap-2">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-10 bg-[#E8E5DF]/70" />
          ))}
        </div>
      </div>
      <div className="space-y-3">
        <Skeleton className="h-4 w-28 bg-[#E8E5DF]" />
        <Skeleton className="h-8 w-full bg-[#E8E5DF]/60" />
      </div>
    </div>
  );
}

export function ProductDetailsSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
        {/* Gallery Skeleton */}
        <div className="lg:col-span-7 space-y-4">
          <Skeleton className="aspect-[3/4] w-full bg-[#E8E5DF]/70" />
          <div className="grid grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="aspect-[3/4] w-full bg-[#E8E5DF]/50" />
            ))}
          </div>
        </div>

        {/* Info Skeleton */}
        <div className="lg:col-span-5 space-y-6 pt-4">
          <Skeleton className="h-3 w-28 bg-[#E8E5DF]" />
          <Skeleton className="h-8 w-4/5 bg-[#E8E5DF]" />
          <Skeleton className="h-6 w-32 bg-[#E8E5DF]" />
          <div className="space-y-2 py-4 border-y border-[#E8E5DF]">
            <Skeleton className="h-4 w-full bg-[#E8E5DF]/60" />
            <Skeleton className="h-4 w-full bg-[#E8E5DF]/60" />
            <Skeleton className="h-4 w-2/3 bg-[#E8E5DF]/60" />
          </div>
          <div className="space-y-3">
            <Skeleton className="h-4 w-24 bg-[#E8E5DF]" />
            <div className="flex gap-2">
              {Array.from({ length: 5 }).map((_, i) => (
                <Skeleton key={i} className="h-10 w-12 bg-[#E8E5DF]/70" />
              ))}
            </div>
          </div>
          <Skeleton className="h-12 w-full bg-[#E8E5DF]" />
        </div>
      </div>
    </div>
  );
}
