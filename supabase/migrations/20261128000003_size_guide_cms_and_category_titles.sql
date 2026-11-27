-- ==============================================================================
-- ELAVIN FASHION HUB — Normalize Common Category Size Guide Titles
-- Migration: 20261128000003_size_guide_cms_and_category_titles.sql
-- ==============================================================================

UPDATE public.size_guides
SET title = 'Kurtis Size Guide',
    updated_at = NOW()
WHERE slug = 'kurtis-standard-guide' AND product_id IS NULL;

UPDATE public.size_guides
SET title = 'Kurta Sets Size Guide',
    updated_at = NOW()
WHERE slug = 'kurti-sets-standard-guide' AND product_id IS NULL;
