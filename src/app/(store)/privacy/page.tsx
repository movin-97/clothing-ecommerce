import React from 'react';
import type { Metadata } from 'next';
import { CmsPageRenderer } from '@/features/cms';

export const metadata: Metadata = {
  title: 'Privacy Policy | Elavin Fashion Hub',
  description:
    'How Elavin Fashion Hub handles customer account, order, and payment data.',
};

export default function PrivacyPolicyPage() {
  return <CmsPageRenderer slug="privacy" breadcrumbLabel="Privacy Policy" />;
}
