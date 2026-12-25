import React from 'react';
import type { Metadata } from 'next';
import { CmsPageRenderer } from '@/features/cms/components/CmsPageRenderer';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Our Story | Elavin Fashion Hub',
  description:
    "Discover the story behind Elavin Fashion Hub and our focused approach to women's Kurtis and Kurta Sets.",
};

export default function OurStoryPage() {
  return <CmsPageRenderer slug="our-story" breadcrumbLabel="Our Story" />;
}
