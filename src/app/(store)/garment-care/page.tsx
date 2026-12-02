import type { Metadata } from 'next';
import { CmsPageRenderer } from '@/features/cms/components/CmsPageRenderer';
import { getCmsPageMetadata } from '@/features/cms/services/cms-server-service';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return getCmsPageMetadata('garment-care', '/garment-care');
}

export default function GarmentCarePage() {
  return <CmsPageRenderer slug="garment-care" breadcrumbLabel="Fabric & Care Guide" />;
}
