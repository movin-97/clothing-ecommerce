import type { Metadata } from 'next';
import { CmsPageRenderer } from '@/features/cms/components/CmsPageRenderer';
import { getCmsPageMetadata } from '@/features/cms/services/cms-server-service';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return getCmsPageMetadata('privacy', '/privacy');
}

export default function PrivacyPolicyPage() {
  return <CmsPageRenderer slug="privacy" breadcrumbLabel="Privacy Policy" />;
}
