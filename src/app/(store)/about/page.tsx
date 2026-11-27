import React from 'react';
import type { Metadata } from 'next';
import { CmsPageRenderer } from '@/features/cms';

export const metadata: Metadata = {
  title: 'About Us | Elavin Fashion Hub',
  description:
    "Elavin Fashion Hub is a dedicated women's ethnic wear label focused on everyday Kurtis and coordinated Kurti Sets.",
};

export default function AboutPage() {
  return <CmsPageRenderer slug="about" breadcrumbLabel="About Us" />;
}
