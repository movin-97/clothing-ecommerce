'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { HomepageBannerData } from '@/features/products/services/homepage-server';

export const DEFAULT_HERO_BANNER_SRC = '/images/default-hero-banner.webp';

interface HeroSectionProps {
  banner: HomepageBannerData | null;
}

/**
 * Full-Width Editorial Campaign Hero — Elavin Fashion Hub
 * Priority order:
 * 1. Valid active Admin-managed custom hero banner (`banners` table in Supabase)
 * 2. Local permanent default hero asset (`/images/default-hero-banner.webp`)
 * 3. Graceful runtime fallback to default asset if custom banner fails to load
 */
export function HeroSection({ banner }: HeroSectionProps) {
  const customImageUrl = banner?.imageUrl?.trim() || '';
  const [failedImageUrl, setFailedImageUrl] = useState<string | null>(null);
  const imageFailed = Boolean(customImageUrl) && failedImageUrl === customImageUrl;

  const activeImageSrc =
    customImageUrl && !imageFailed ? customImageUrl : DEFAULT_HERO_BANNER_SRC;
  const activeImageAlt =
    customImageUrl && !imageFailed
      ? banner?.altText?.trim() || banner?.title?.trim() || 'Elavin Fashion Hub Collection'
      : 'Elavin Fashion Hub — Curated Indian Women\'s Ethnic Wear Collection';

  const headline = banner?.title?.trim() || 'Timeless Ethnic Elegance';
  const primaryHref = banner?.destinationUrl?.trim() || '/products';

  return (
    <section
      aria-label="Featured Collection Hero"
      className="relative w-full min-h-[460px] sm:min-h-[540px] lg:min-h-[600px] overflow-hidden bg-[#F6F2EB] border-b border-[#E5DDD2] flex items-center"
    >
      {/* Full-Width Background Campaign Photography */}
      <Image
        src={activeImageSrc}
        alt={activeImageAlt}
        fill
        priority
        sizes="100vw"
        unoptimized={activeImageSrc.startsWith('http')}
        onError={() => {
          if (activeImageSrc !== DEFAULT_HERO_BANNER_SRC) {
            setFailedImageUrl(customImageUrl);
          }
        }}
        className="object-cover object-[74%_18%] sm:object-[72%_16%] lg:object-center"
      />

      {/* Subtle directional ivory gradient overlay for crisp left-aligned typography */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#F6F2EB]/92 via-[#F6F2EB]/72 to-[#F6F2EB]/12 lg:from-[#F6F2EB]/82 lg:via-[#F6F2EB]/42 lg:to-transparent"
      />

      {/* Subtle architectural burgundy accent bar */}
      <div
        className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-[#5A1E2B]"
        aria-hidden="true"
      />

      {/* Foreground Editorial Copy & CTA */}
      <div className="relative z-10 mx-auto w-full max-w-7xl px-5 py-14 sm:px-8 sm:py-20 lg:px-10">
        <div className="max-w-lg space-y-5 sm:space-y-6">
          <div className="inline-flex items-center gap-2.5 border-b border-[#5A1E2B]/50 pb-1.5 text-[10px] sm:text-[11px] font-medium tracking-[0.24em] text-[#5A1E2B] uppercase">
            <span>Elavin Fashion Hub</span>
          </div>

          <h1 className="font-serif text-3xl sm:text-5xl lg:text-[54px] font-normal tracking-tight text-[#141413] leading-[1.08]">
            {headline}
          </h1>

          <p className="max-w-md text-sm sm:text-[15px] leading-relaxed text-[#3F3D39] font-light">
            Curated Indian women&apos;s Kurtis and coordinated Kurta Sets crafted with refined silhouettes and effortless grace.
          </p>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
            <Link
              href={primaryHref}
              className="inline-flex items-center justify-center gap-2.5 bg-[#5A1E2B] px-8 py-3.5 text-xs font-medium tracking-[0.18em] text-[#FBFBF9] uppercase transition hover:bg-[#141413] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5A1E2B] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F2EB]"
            >
              <span>Explore Collection</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>

            <Link
              href="/categories"
              className="inline-flex items-center justify-center gap-2 border border-[#141413]/75 bg-[#F6F2EB]/60 backdrop-blur-[2px] px-7 py-3.5 text-xs font-medium tracking-[0.18em] text-[#141413] uppercase transition hover:border-[#141413] hover:bg-[#141413] hover:text-[#FBFBF9] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F6F2EB]"
            >
              <span>Browse Categories</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
