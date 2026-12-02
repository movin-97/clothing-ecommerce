import 'server-only';

import { getPublicServerClient } from '@/lib/supabase/public-server';
import { mapSizeGuideRow, type SizeGuideRecord } from './size-guide-service';

export async function fetchPublishedCategorySizeGuidesServer(): Promise<SizeGuideRecord[]> {
  const supabase = getPublicServerClient();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('size_guides')
    .select('*')
    .eq('is_published', true)
    .in('category_slug', ['kurtis', 'kurti-sets'])
    .is('variety_slug', null)
    .is('product_id', null)
    .order('title', { ascending: true })
    .limit(10);

  if (error) {
    console.error('[SizeGuide] Published category chart query failed.', { code: error.code });
    return [];
  }

  return (data ?? []).map((row) => mapSizeGuideRow(row as Record<string, unknown>));
}
