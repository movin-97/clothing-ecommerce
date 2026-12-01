-- Storefront catalog pagination and customer delivery-window enforcement.

CREATE OR REPLACE FUNCTION public.get_storefront_product_page(
  p_filters JSONB DEFAULT '{}'::jsonb,
  p_page INTEGER DEFAULT 1,
  p_page_size INTEGER DEFAULT 20,
  p_collection_slug TEXT DEFAULT NULL,
  p_new_arrivals BOOLEAN DEFAULT FALSE
)
RETURNS TABLE(products JSONB, total_count BIGINT)
LANGUAGE SQL
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $$
  WITH filter_values AS (
    SELECT
      GREATEST(COALESCE(p_page, 1), 1) AS page_number,
      LEAST(GREATEST(COALESCE(p_page_size, 20), 1), 20) AS page_size,
      COALESCE(p_filters, '{}'::jsonb) AS filters
  ),
  filtered AS (
    SELECT p.*
    FROM public.products AS p
    CROSS JOIN filter_values AS f
    WHERE p.status = 'PUBLISHED'
      AND p.is_archived = FALSE
      AND (p_collection_slug IS NULL OR p_collection_slug = ANY(COALESCE(p.collection_slugs, '{}'))
        OR p.collection_slug = p_collection_slug OR p_collection_slug = ANY(COALESCE(p.tags, '{}'))
        OR p.category_slug = p_collection_slug)
      AND (NOT p_new_arrivals OR p.is_new OR 'new-arrivals' = ANY(COALESCE(p.tags, '{}'))
        OR 'new-arrivals' = ANY(COALESCE(p.collection_slugs, '{}')) OR p.collection_slug = 'new-arrivals')
      AND (COALESCE(jsonb_typeof(f.filters->'categories'), 'null') <> 'array'
        OR jsonb_array_length(f.filters->'categories') = 0
        OR COALESCE(p.category_slug, '') = ANY(ARRAY(SELECT lower(trim(value)) FROM jsonb_array_elements_text(f.filters->'categories') value))
        OR COALESCE(p.tags, '{}') && ARRAY(SELECT lower(trim(value)) FROM jsonb_array_elements_text(f.filters->'categories') value))
      AND (COALESCE(jsonb_typeof(f.filters->'varieties'), 'null') <> 'array'
        OR jsonb_array_length(f.filters->'varieties') = 0
        OR COALESCE(p.variety_slug, '') = ANY(ARRAY(SELECT lower(trim(value)) FROM jsonb_array_elements_text(f.filters->'varieties') value))
        OR COALESCE(lower(p.variety_name), '') = ANY(ARRAY(SELECT lower(trim(value)) FROM jsonb_array_elements_text(f.filters->'varieties') value)))
      AND (COALESCE(jsonb_typeof(f.filters->'fabrics'), 'null') <> 'array'
        OR jsonb_array_length(f.filters->'fabrics') = 0
        OR EXISTS (SELECT 1 FROM jsonb_array_elements_text(f.filters->'fabrics') x(value)
          WHERE COALESCE(p.fabric, '') ILIKE '%' || x.value || '%'
             OR COALESCE(p.fabric_details, '') ILIKE '%' || x.value || '%'
             OR EXISTS (SELECT 1 FROM unnest(COALESCE(p.details, '{}')) detail WHERE detail ILIKE '%' || x.value || '%')))
      AND (COALESCE(jsonb_typeof(f.filters->'sizes'), 'null') <> 'array' OR jsonb_array_length(f.filters->'sizes') = 0
        OR COALESCE(p.sizes, '{}') && ARRAY(SELECT upper(value) FROM jsonb_array_elements_text(f.filters->'sizes') value)
        OR EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(p.colors, '[]'::jsonb)) c
          WHERE jsonb_typeof(c) = 'object' AND COALESCE(c->'sizes', '[]'::jsonb) ?| ARRAY(SELECT upper(value) FROM jsonb_array_elements_text(f.filters->'sizes') value)))
      AND (COALESCE(jsonb_typeof(f.filters->'colors'), 'null') <> 'array' OR jsonb_array_length(f.filters->'colors') = 0
        OR EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(p.colors, '[]'::jsonb)) c
          WHERE EXISTS (SELECT 1 FROM jsonb_array_elements_text(f.filters->'colors') color(value)
            WHERE lower(COALESCE(c->>'name', '')) LIKE '%' || lower(trim(color.value)) || '%')))
      AND (COALESCE(jsonb_typeof(f.filters->'priceRange'), 'null') <> 'array' OR jsonb_array_length(f.filters->'priceRange') <> 2
        OR p.base_price BETWEEN (f.filters->'priceRange'->>0)::numeric AND (f.filters->'priceRange'->>1)::numeric)
      AND (COALESCE(f.filters->>'availability', 'all') <> 'in_stock' OR (p.stock_status <> 'OUT_OF_STOCK' AND p.total_stock > 0))
      AND (NULLIF(trim(f.filters->>'searchQuery'), '') IS NULL OR NOT EXISTS (
        SELECT 1 FROM regexp_split_to_table(lower(trim(f.filters->>'searchQuery')), '[[:space:]]+') token
        WHERE COALESCE(p.search_text, lower(concat_ws(' ', p.name, p.sku, p.description))) NOT LIKE '%' || token || '%'))
  ),
  ordered AS (
    SELECT filtered.*,
      CASE WHEN (SELECT filters->>'sort' FROM filter_values) = 'price_asc' THEN base_price END AS price_asc,
      CASE WHEN (SELECT filters->>'sort' FROM filter_values) = 'price_desc' THEN base_price END AS price_desc,
      CASE WHEN COALESCE((SELECT filters->>'sort' FROM filter_values), 'recommended') = 'recommended' AND is_featured THEN 0 ELSE 1 END AS featured_rank,
      CASE WHEN COALESCE((SELECT filters->>'sort' FROM filter_values), 'recommended') = 'recommended' AND is_trending THEN 0 ELSE 1 END AS trending_rank
    FROM filtered
  ),
  page_rows AS (
    SELECT * FROM ordered
    ORDER BY price_asc ASC NULLS LAST, price_desc DESC NULLS LAST, featured_rank, trending_rank, created_at DESC, id ASC
    OFFSET ((SELECT page_number - 1 FROM filter_values) * (SELECT page_size FROM filter_values))
    LIMIT (SELECT page_size FROM filter_values)
  )
  SELECT COALESCE((SELECT jsonb_agg(to_jsonb(page_rows)) FROM page_rows), '[]'::jsonb),
    (SELECT count(*) FROM filtered);
$$;

REVOKE ALL ON FUNCTION public.get_storefront_product_page(JSONB, INTEGER, INTEGER, TEXT, BOOLEAN) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_storefront_product_page(JSONB, INTEGER, INTEGER, TEXT, BOOLEAN) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.enforce_order_request_delivery_window()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $$
DECLARE
  v_customer_id UUID;
  v_order_status TEXT;
  v_delivered_at TIMESTAMPTZ;
BEGIN
  IF NEW.request_type NOT IN ('RETURN', 'EXCHANGE') THEN
    RETURN NEW;
  END IF;

  SELECT customer_id, order_status, delivered_at
    INTO v_customer_id, v_order_status, v_delivered_at
    FROM public.orders
   WHERE id = NEW.order_id
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found.';
  END IF;
  IF NEW.customer_id IS DISTINCT FROM v_customer_id THEN
    RAISE EXCEPTION 'Order request customer does not match the order owner.';
  END IF;
  IF auth.uid() IS NOT NULL AND NOT public.is_staff() AND v_customer_id <> auth.uid() THEN
    RAISE EXCEPTION 'Unauthorized: you can only create requests for your own orders.';
  END IF;
  IF v_order_status <> 'DELIVERED' OR v_delivered_at IS NULL THEN
    RAISE EXCEPTION 'Return and exchange requests are available only for delivered orders with a recorded delivery time.';
  END IF;
  IF clock_timestamp() >= v_delivered_at + INTERVAL '7 days' THEN
    RAISE EXCEPTION 'Return and Exchange period has expired.';
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_order_request_delivery_window() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS trg_order_request_delivery_window ON public.order_requests;
CREATE TRIGGER trg_order_request_delivery_window
  BEFORE INSERT ON public.order_requests
  FOR EACH ROW EXECUTE FUNCTION public.enforce_order_request_delivery_window();
