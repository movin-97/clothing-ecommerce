import type { Metadata } from 'next';
import { CmsPageRenderer } from '@/features/cms/components/CmsPageRenderer';
import { getCmsPageMetadata } from '@/features/cms/services/cms-server-service';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return getCmsPageMetadata('terms', '/terms');
}

export default function TermsPage() {
  return <CmsPageRenderer slug="terms" breadcrumbLabel="Terms & Conditions" />;
}
