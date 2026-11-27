import React from 'react';
import type { Metadata } from 'next';
import { CmsPageRenderer } from '@/features/cms';

export const metadata: Metadata = {
  title: 'Terms & Conditions | Elavin Fashion Hub',
  description:
    'Terms and conditions governing purchases, GST-inclusive INR pricing, and order fulfillment at Elavin Fashion Hub.',
};

export default function TermsPage() {
  return <CmsPageRenderer slug="terms" breadcrumbLabel="Terms & Conditions" />;
}
