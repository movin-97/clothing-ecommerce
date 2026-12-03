import 'server-only';

import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import type { Metadata } from 'next';
import { getPublicServerClient } from '@/lib/supabase/public-server';
import { mapCmsRow, type CmsPageRecord, type CmsPageSlug } from './cms-page-model';

const fetchPublishedCmsPageCached = unstable_cache(async (
  slug: CmsPageSlug
): Promise<CmsPageRecord | null> => {
  const supabase = getPublicServerClient();
  if (!supabase) throw new Error('Public CMS data source is unavailable.');

  const { data, error } = await supabase
    .from('cms_pages')
    .select('*')
    .eq('slug', slug)
    .eq('is_published', true)
    .maybeSingle();

  if (error) {
    console.error('[CMS] Published page query failed.', { slug, code: error.code });
    throw new Error('Published CMS content could not be loaded.');
  }

  return data ? mapCmsRow(data as Record<string, unknown>) : null;
}, ['published-cms-page'], { revalidate: 300, tags: ['published-cms-pages'] });

/** Render deduplication layered over a five-minute public content cache. */
export const fetchPublishedCmsPageServer = cache(fetchPublishedCmsPageCached);

export async function getCmsPageMetadata(slug: CmsPageSlug, pathname: string): Promise<Metadata> {
  const page = await fetchPublishedCmsPageServer(slug);
  if (!page) {
    return {
      title: { absolute: 'Page unavailable | Elavin Fashion Hub' },
      robots: { index: false, follow: false },
    };
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://elavinfashionhub.com';
  const canonical = new URL(pathname, siteUrl).toString();
  const title = page.seoTitle?.trim() || page.title;
  const description = page.seoDescription?.trim() || page.description;

  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    robots: { index: true, follow: true },
    openGraph: {
      type: 'website',
      title,
      description,
      url: canonical,
      siteName: 'Elavin Fashion Hub',
    },
    twitter: { card: 'summary', title, description },
  };
}
