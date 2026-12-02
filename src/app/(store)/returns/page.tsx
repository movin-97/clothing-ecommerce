import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/shared';
import { CmsPageRenderer } from '@/features/cms/components/CmsPageRenderer';
import { getCmsPageMetadata } from '@/features/cms/services/cms-server-service';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return getCmsPageMetadata('returns', '/returns');
}

export default function ReturnsPolicyPage() {
  return (
    <CmsPageRenderer slug="returns" breadcrumbLabel="Return & Exchange Policy">
      <aside className="border border-[#E8E5DF] bg-white p-5 sm:p-6">
        <h2 className="font-serif text-lg text-[#141413]">View available order requests</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#55534E]">
          The options shown for an order depend on its status and the request type. If the standard return option you need is not available in your account, contact support before sending the item.
        </p>
        <Link href="/account/orders" className="mt-4 inline-block">
          <Button variant="primary" size="md">Go to My Orders</Button>
        </Link>
      </aside>
    </CmsPageRenderer>
  );
}
