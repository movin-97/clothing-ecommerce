import type { Metadata } from 'next';
import { CmsPageRenderer } from '@/features/cms/components/CmsPageRenderer';
import { getCmsPageMetadata } from '@/features/cms/services/cms-server-service';
import { fetchPublishedCategorySizeGuidesServer } from '@/features/size-guides/services/size-guide-server-service';
import { SizeGuideTables } from './SizeGuideTables';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return getCmsPageMetadata('size-guide', '/size-guide');
}

export default async function SizeGuidePage() {
  const guides = await fetchPublishedCategorySizeGuidesServer();

  return (
    <CmsPageRenderer slug="size-guide" breadcrumbLabel="Women’s Size Guide">
      <section className="space-y-5" aria-labelledby="published-size-charts">
        <h2 id="published-size-charts" className="font-serif text-xl text-[#141413] sm:text-2xl">
          Published Kurtis and Kurta Sets charts
        </h2>
        <SizeGuideTables guides={guides} />
      </section>
    </CmsPageRenderer>
  );
}
