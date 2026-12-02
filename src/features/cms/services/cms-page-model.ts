export type CmsPageSlug =
  | 'about'
  | 'our-story'
  | 'shipping'
  | 'returns'
  | 'terms'
  | 'privacy'
  | 'size-guide'
  | 'garment-care'
  | (string & {});

export interface CmsPageRecord {
  id: string;
  slug: string;
  title: string;
  eyebrow: string;
  description: string;
  contentMarkdown: string;
  heroImage: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  isPublished: boolean;
  updatedAt: string;
}

export interface UpsertCmsPagePayload {
  id?: string;
  slug: string;
  title: string;
  eyebrow: string;
  description: string;
  contentMarkdown: string;
  heroImage?: string | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  isPublished: boolean;
}

export function mapCmsRow(row: Record<string, unknown>): CmsPageRecord {
  return {
    id: String(row.id),
    slug: String(row.slug),
    title: String(row.title),
    eyebrow: typeof row.eyebrow === 'string' ? row.eyebrow : '',
    description: typeof row.description === 'string' ? row.description : '',
    contentMarkdown: typeof row.content_markdown === 'string' ? row.content_markdown : '',
    heroImage: typeof row.hero_image === 'string' ? row.hero_image : null,
    seoTitle: typeof row.seo_title === 'string' ? row.seo_title : null,
    seoDescription: typeof row.seo_description === 'string' ? row.seo_description : null,
    isPublished: Boolean(row.is_published),
    updatedAt: typeof row.updated_at === 'string' ? row.updated_at : new Date().toISOString(),
  };
}
