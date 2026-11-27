-- ==============================================================================
-- ATELIER WOMEN — Database Seed Script
-- Supabase PostgreSQL Catalog Seeding (Categories, Collections, Products, Inventory)
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Categories
-- ------------------------------------------------------------------------------
INSERT INTO public.categories (id, slug, name, headline, description, hero_image, is_active, display_order)
VALUES
  (
    'cat-dresses',
    'dresses',
    'Dresses & Gowns',
    'Fluid Silhouettes & Sculpted Silk',
    'Cut with architectural precision from heavy silk crepe, fluid mulberry silk, and airy linen. Designed for timeless day-to-evening elegance.',
    'https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=1600&auto=format&fit=crop',
    true,
    1
  ),
  (
    'cat-ethnic-wear',
    'ethnic-wear',
    'Kurtas & Ethnic Sets',
    'Hand-Spun Chanderi & Bespoke Weaves',
    'An ode to Indian heritage craftsmanship. Delicate zardozi embroidery, handloom Chanderi weaves, and sheer tissue organza ensembles.',
    'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=1600&auto=format&fit=crop',
    true,
    2
  ),
  (
    'cat-tops',
    'tops',
    'Tops & Tailored Shirts',
    'Linen Blouses & Giza Cotton Separates',
    'Effortless shirting meticulously finished with natural mother-of-pearl buttons, clean mandarin collars, and structured shoulder lines.',
    'https://images.unsplash.com/photo-1564257631407-4deb1f99d992?q=80&w=1600&auto=format&fit=crop',
    true,
    3
  ),
  (
    'cat-bottom-wear',
    'bottom-wear',
    'Trousers & Skirts',
    'High-Rise Drape & Tailored Precision',
    'Wide-leg trousers and column skirts engineered with double knife pleats, extended waistbands, and impeccable drape.',
    'https://images.unsplash.com/photo-1509631179647-0177331693ae?q=80&w=1600&auto=format&fit=crop',
    true,
    4
  )
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  headline = EXCLUDED.headline,
  description = EXCLUDED.description,
  hero_image = EXCLUDED.hero_image,
  is_active = EXCLUDED.is_active,
  display_order = EXCLUDED.display_order;

-- ------------------------------------------------------------------------------
-- 2. Collections
-- ------------------------------------------------------------------------------
INSERT INTO public.collections (id, slug, name, title, subtitle, editorial_narrative, banner_image, is_active, season, display_order)
VALUES
  (
    'coll-new-arrivals',
    'new-arrivals',
    'The New Season Edit',
    'The New Season Edit',
    'Autumn / Festive 2026 Curations',
    'A study in quiet luxury. Unveiling fluid handloom silks, architectural tailored coordinates, and artisanal embroidery shaped for the discerning wardrobe.',
    'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=1800&auto=format&fit=crop',
    true,
    'Autumn / Festive 2026',
    1
  ),
  (
    'coll-festive-silks',
    'festive-silks',
    'The Festive Silk Archive',
    'The Festive Silk Archive',
    'Handcrafted Chanderi & Organza Ensembles',
    'Celebrating ceremonial splendor with rich vegetable-dyed silks, muted antique zari threads, and layered artisanal silhouettes that honor generational textile art.',
    'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?q=80&w=1800&auto=format&fit=crop',
    true,
    'Festive 2026',
    2
  ),
  (
    'coll-monochrome',
    'monochrome',
    'The Ivory & Noir Edit',
    'The Ivory & Noir Edit',
    'Sculpted Silhouettes & Tailored Separates',
    'Pure contrast and elevated restraint. Sculptural evening dresses, pristine chalk-white tunics, and deep noir tailored trousers designed without superfluous ornament.',
    'https://images.unsplash.com/photo-1485230895905-ec40ba36b9bc?q=80&w=1800&auto=format&fit=crop',
    true,
    'Permanent Capsule',
    3
  ),
  (
    'coll-resort',
    'resort',
    'Summer Linen & Resort',
    'Summer Linen & Resort',
    'Breathable European Flax & Fluid Shapes',
    'Understated warm-weather luxury. Made exclusively from certified European flax linen, featuring relaxed kimono sleeves, sun-bleached hues, and unlined comfort.',
    'https://images.unsplash.com/photo-1469334031218-e382a71b716b?q=80&w=1800&auto=format&fit=crop',
    true,
    'Resort 2026',
    4
  )
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  title = EXCLUDED.title,
  subtitle = EXCLUDED.subtitle,
  editorial_narrative = EXCLUDED.editorial_narrative,
  banner_image = EXCLUDED.banner_image,
  is_active = EXCLUDED.is_active,
  season = EXCLUDED.season,
  display_order = EXCLUDED.display_order;

-- ------------------------------------------------------------------------------
-- 3. Products
-- ------------------------------------------------------------------------------
INSERT INTO public.products (
  id, slug, name, brand_id, category_id, collection_ids,
  base_price, original_price, discount_badge, status,
  is_archived, is_featured, is_trending, is_new,
  images, color_name, color_hex, available_sizes,
  stock_status, total_stock, description, details,
  created_at, updated_at
)
VALUES
  (
    'prod-w-01',
    'zari-embroidered-chanderi-kurta-set',
    'Zari Embroidered Chanderi Kurta Set',
    'atelier-women',
    'cat-ethnic-wear',
    ARRAY['festive-silks', 'new-arrivals'],
    8990,
    10990,
    '18% OFF',
    'PUBLISHED',
    false,
    true,
    true,
    true,
    ARRAY[
      'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1544441893-675973e31985?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=1200&auto=format&fit=crop'
    ],
    'Sage Green',
    '#8A9A86',
    ARRAY['XS', 'S', 'M', 'L', 'XL'],
    'IN_STOCK',
    18,
    'A masterpiece of artisanal grace. Woven from fine hand-spun Chanderi silk with delicate zardozi needlework along the notched neckline. Accompanied by tailored cigarette trousers and a lightweight sheer tissue organza dupatta bordered in antique gold foil work.',
    '{
      "fabric": "70% Handloom Chanderi Silk, 30% Cotton Weave",
      "weave": "Hand-loomed in Madhya Pradesh, India",
      "fit": "Relaxed straight silhouette with tailored trousers",
      "care": "Dry clean only. Store in muslin cloth.",
      "origin": "Designed in our Mumbai atelier, handcrafted in Maheshwar.",
      "lining": "100% Breathable Mulmul Cotton lining throughout",
      "modelWearing": "Model is 5''9\" and wearing size S"
    }'::jsonb,
    '2026-11-10T10:00:00.000Z',
    '2026-11-10T10:00:00.000Z'
  ),
  (
    'prod-w-02',
    'pleated-silk-crepe-midi-dress',
    'Pleated Silk Crepe Midi Dress',
    'atelier-women',
    'cat-dresses',
    ARRAY['monochrome', 'new-arrivals'],
    11490,
    13990,
    '18% OFF',
    'PUBLISHED',
    false,
    true,
    false,
    true,
    ARRAY[
      'https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1496747611176-843222e1e57c?q=80&w=1200&auto=format&fit=crop'
    ],
    'Champagne Ivory',
    '#F5EFE6',
    ARRAY['XS', 'S', 'M', 'L'],
    'IN_STOCK',
    12,
    'Engineered from weighted 100% silk crepe de chine. Features an asymmetric draped cowl neckline, knife-pleated skirt fluting gracefully below the knee, and an optional self-tie waist belt.',
    '{
      "fabric": "100% Pure Mulberry Silk Crepe (19 Momme)",
      "weave": "Italian woven crepe",
      "fit": "Fluid fit through bodice, draped skirt",
      "care": "Specialist dry clean only. Cool iron on reverse.",
      "origin": "Atelier bespoke tailoring.",
      "lining": "Unlined for featherweight fluidity",
      "modelWearing": "Model is 5''10\" and wearing size XS"
    }'::jsonb,
    '2026-11-08T10:00:00.000Z',
    '2026-11-08T10:00:00.000Z'
  ),
  (
    'prod-w-03',
    'handwoven-linen-peplum-blouse',
    'Handwoven Linen Peplum Blouse',
    'atelier-women',
    'cat-tops',
    ARRAY['resort', 'new-arrivals'],
    4290,
    4990,
    '14% OFF',
    'PUBLISHED',
    false,
    false,
    true,
    true,
    ARRAY[
      'https://images.unsplash.com/photo-1564257631407-4deb1f99d992?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1596755094514-f87e34085b2c?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?q=80&w=1200&auto=format&fit=crop'
    ],
    'Warm Oat',
    '#D6CEBE',
    ARRAY['S', 'M', 'L', 'XL'],
    'IN_STOCK',
    24,
    'Cut from premium French flax linen pre-washed for vintage softness. Detailed with a mandarin stand collar, natural Troca shell button fastening, and tailored waist gathers that flare softly over hips.',
    '{
      "fabric": "100% Certified European Flax Linen (160 GSM)",
      "weave": "Plain weave linen",
      "fit": "Tailored waist with relaxed peplum flare",
      "care": "Machine wash delicate at 30°C. Line dry in shade.",
      "origin": "Sourced from Normandy, crafted in India.",
      "lining": "Unlined",
      "modelWearing": "Model is 5''8\" and wearing size S"
    }'::jsonb,
    '2026-11-05T10:00:00.000Z',
    '2026-11-05T10:00:00.000Z'
  ),
  (
    'prod-w-04',
    'wide-leg-high-waist-pleated-trousers',
    'Wide-Leg High-Waist Pleated Trousers',
    'atelier-women',
    'cat-bottom-wear',
    ARRAY['monochrome', 'new-arrivals'],
    5990,
    NULL,
    NULL,
    'PUBLISHED',
    false,
    true,
    false,
    true,
    ARRAY[
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1485230895905-ec40ba36b9bc?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?q=80&w=1200&auto=format&fit=crop'
    ],
    'Noir Charcoal',
    '#1F1E1D',
    ARRAY['XS', 'S', 'M', 'L', 'XL'],
    'IN_STOCK',
    15,
    'Impeccably tailored trousers with a generous wide-leg cut and an ultra high rise. Deep forward pleats create an elegant, fluid drape in motion. Finished with side slant pockets and back welt pockets.',
    '{
      "fabric": "65% Virgin Wool, 30% Viscose, 5% Elastane",
      "weave": "Fine tropical wool twill",
      "fit": "Ultra high-rise, relaxed wide leg with full break",
      "care": "Dry clean only. Steam gently.",
      "origin": "Precision tailored in Bangalore.",
      "lining": "Partial cupro lining to the knee",
      "modelWearing": "Model is 5''10\" and wearing size S (inseam 32\")"
    }'::jsonb,
    '2026-11-02T10:00:00.000Z',
    '2026-11-02T10:00:00.000Z'
  ),
  (
    'prod-w-05',
    'mulberry-silk-wrap-maxi-dress',
    'Mulberry Silk Wrap Maxi Dress',
    'atelier-women',
    'cat-dresses',
    ARRAY['festive-silks', 'new-arrivals'],
    14990,
    17990,
    '17% OFF',
    'PUBLISHED',
    false,
    true,
    true,
    true,
    ARRAY[
      'https://images.unsplash.com/photo-1496747611176-843222e1e57c?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=1200&auto=format&fit=crop'
    ],
    'Terracotta Clay',
    '#A75D43',
    ARRAY['XS', 'S', 'M', 'L'],
    'LOW_STOCK',
    4,
    'Sweeping floor-length silhouette tailored from rich hand-dyed mulberry silk satin. Balloon bishop sleeves gather into slim buttoned cuffs, while an interior waist tie ensures a secure, personalized drape.',
    '{
      "fabric": "100% Pure Mulberry Silk Satin (22 Momme)",
      "weave": "Lustrous satin finish",
      "fit": "True wrap silhouette with adjustable waist closure",
      "care": "Eco dry clean only. Do not tumble dry.",
      "origin": "Bengaluru silk weaving cluster.",
      "lining": "French seam construction throughout",
      "modelWearing": "Model is 5''9\" and wearing size M"
    }'::jsonb,
    '2026-10-28T10:00:00.000Z',
    '2026-10-28T10:00:00.000Z'
  ),
  (
    'prod-w-06',
    'raw-silk-hand-block-print-anarkali',
    'Raw Silk Hand-Block Print Anarkali',
    'atelier-women',
    'cat-ethnic-wear',
    ARRAY['festive-silks'],
    12990,
    NULL,
    NULL,
    'PUBLISHED',
    false,
    false,
    true,
    false,
    ARRAY[
      'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1544441893-675973e31985?q=80&w=1200&auto=format&fit=crop'
    ],
    'Dusty Rose',
    '#C99E98',
    ARRAY['S', 'M', 'L', 'XL'],
    'IN_STOCK',
    9,
    'A graceful kalidaar Anarkali crafted from tactile Bhagalpuri raw silk. Hand-block stamped with antique silver metallic motifs by master artisans in Bagru, Jaipur. Includes tone-on-tone silk pants and silk dupatta.',
    '{
      "fabric": "100% Handspun Bhagalpuri Raw Silk",
      "weave": "Tussar raw texture with natural slubs",
      "fit": "Fitted empire bodice with voluminous 24-kali flared skirt",
      "care": "Specialist dry clean. Wrap in breathable fabric.",
      "origin": "Printed in Bagru, Rajasthan.",
      "lining": "Soft cotton mulmul inner slip included",
      "modelWearing": "Model is 5''8\" and wearing size S"
    }'::jsonb,
    '2026-10-20T10:00:00.000Z',
    '2026-10-20T10:00:00.000Z'
  ),
  (
    'prod-w-07',
    'tailored-double-breasted-wool-blazer',
    'Tailored Double-Breasted Wool Blazer',
    'atelier-women',
    'cat-tops',
    ARRAY['monochrome'],
    9990,
    11990,
    '16% OFF',
    'PUBLISHED',
    false,
    false,
    false,
    false,
    ARRAY[
      'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?q=80&w=1200&auto=format&fit=crop'
    ],
    'Camel Melange',
    '#C2A580',
    ARRAY['XS', 'S', 'M', 'L'],
    'IN_STOCK',
    11,
    'An uncompromised tailored staple. Sharp peaked lapels, structured shoulder pads, and genuine horn buttons. Perfect for pairing with matching trousers or thrown over evening slip dresses.',
    '{
      "fabric": "80% Fine Merino Wool, 20% Polyamide for structure",
      "weave": "Heavy cavalry twill",
      "fit": "Structured oversized boyfriend silhouette",
      "care": "Dry clean only.",
      "origin": "Crafted in Jaipur.",
      "lining": "100% Satin Bemberg Cupro lining",
      "modelWearing": "Model is 5''9\" and wearing size S"
    }'::jsonb,
    '2026-10-15T10:00:00.000Z',
    '2026-10-15T10:00:00.000Z'
  ),
  (
    'prod-w-08',
    'tiered-mulmul-cotton-summer-kurta',
    'Tiered Mulmul Cotton Summer Kurta',
    'atelier-women',
    'cat-ethnic-wear',
    ARRAY['resort'],
    3990,
    NULL,
    NULL,
    'PUBLISHED',
    false,
    false,
    true,
    false,
    ARRAY[
      'https://images.unsplash.com/photo-1544441893-675973e31985?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1595777457583-95e059d581b8?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=1200&auto=format&fit=crop'
    ],
    'Chalk White',
    '#FBFBF9',
    ARRAY['XS', 'S', 'M', 'L', 'XL'],
    'IN_STOCK',
    30,
    'A breathable, airy summer staple. Handwoven from superfine 100s count mulmul cotton with handmade crochet lace insertions between tiers and a gently gathered split neckline.',
    '{
      "fabric": "100% Fine Organic Mulmul Cotton",
      "weave": "Featherlight plain weave",
      "fit": "Easy tiered silhouette with 3/4 sleeves",
      "care": "Gentle hand wash cold. Medium steam iron.",
      "origin": "Bengal handloom weavers collective.",
      "lining": "Unlined semi-sheer weave; pair with a camisole if preferred",
      "modelWearing": "Model is 5''8\" and wearing size S"
    }'::jsonb,
    '2026-10-10T10:00:00.000Z',
    '2026-10-10T10:00:00.000Z'
  ),
  (
    'prod-w-09',
    'draped-asymmetric-satin-midi-skirt',
    'Draped Asymmetric Satin Midi Skirt',
    'atelier-women',
    'cat-bottom-wear',
    ARRAY['monochrome', 'resort'],
    4790,
    NULL,
    NULL,
    'PUBLISHED',
    false,
    false,
    false,
    false,
    ARRAY[
      'https://images.unsplash.com/photo-1485230895905-ec40ba36b9bc?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1509631179647-0177331693ae?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1564257631407-4deb1f99d992?q=80&w=1200&auto=format&fit=crop'
    ],
    'Champagne Ivory',
    '#F5EFE6',
    ARRAY['XS', 'S', 'M', 'L'],
    'IN_STOCK',
    14,
    'Cut on the bias from high-luster hammer satin. Features an elasticized concealed waistband, waterfall side drape, and raw picot edge finish that dances with each stride.',
    '{
      "fabric": "100% Silk-Touch Japanese Hammer Satin",
      "weave": "Bias cut crepe back satin",
      "fit": "Mid-rise with bias drape clinging gently to contours",
      "care": "Hand wash cold or dry clean. Hang dry.",
      "origin": "Crafted in Mumbai.",
      "lining": "Unlined",
      "modelWearing": "Model is 5''9\" and wearing size XS"
    }'::jsonb,
    '2026-10-05T10:00:00.000Z',
    '2026-10-05T10:00:00.000Z'
  ),
  (
    'prod-w-10',
    'organza-overlay-embroidered-tunic',
    'Organza Overlay Embroidered Tunic',
    'atelier-women',
    'cat-ethnic-wear',
    ARRAY['festive-silks'],
    9490,
    11200,
    '15% OFF',
    'PUBLISHED',
    false,
    false,
    false,
    false,
    ARRAY[
      'https://images.unsplash.com/photo-1583391733956-3750e0ff4e8b?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1610030469983-98e550d6193c?q=80&w=1200&auto=format&fit=crop',
      'https://images.unsplash.com/photo-1544441893-675973e31985?q=80&w=1200&auto=format&fit=crop'
    ],
    'Taupe Gold',
    '#9E8975',
    ARRAY['S', 'M', 'L'],
    'OUT_OF_STOCK',
    0,
    'A celestial layering piece in gossamer silk organza. Accentuated with Kashmiri tilla needle embroidery along cuffs and hem. Accompanied by an inner raw silk slip.',
    '{
      "fabric": "100% Pure Silk Organza overlay with raw silk slip",
      "weave": "Crisp handloom organza",
      "fit": "Straight boxy overlay with slim slip dress",
      "care": "Specialist dry clean only.",
      "origin": "Srinagar tilla artisans.",
      "lining": "Detachable inner slip included",
      "modelWearing": "Model is 5''9\" and wearing size S"
    }'::jsonb,
    '2026-09-28T10:00:00.000Z',
    '2026-09-28T10:00:00.000Z'
  )
ON CONFLICT (id) DO UPDATE SET
  slug = EXCLUDED.slug,
  name = EXCLUDED.name,
  brand_id = EXCLUDED.brand_id,
  category_id = EXCLUDED.category_id,
  collection_ids = EXCLUDED.collection_ids,
  base_price = EXCLUDED.base_price,
  original_price = EXCLUDED.original_price,
  discount_badge = EXCLUDED.discount_badge,
  status = EXCLUDED.status,
  is_archived = EXCLUDED.is_archived,
  is_featured = EXCLUDED.is_featured,
  is_trending = EXCLUDED.is_trending,
  is_new = EXCLUDED.is_new,
  images = EXCLUDED.images,
  color_name = EXCLUDED.color_name,
  color_hex = EXCLUDED.color_hex,
  available_sizes = EXCLUDED.available_sizes,
  stock_status = EXCLUDED.stock_status,
  total_stock = EXCLUDED.total_stock,
  description = EXCLUDED.description,
  details = EXCLUDED.details,
  updated_at = NOW();

-- ------------------------------------------------------------------------------
-- 4. Inventory
-- ------------------------------------------------------------------------------
INSERT INTO public.inventory (id, product_id, size, quantity, reserved, committed, sku, updated_at)
VALUES
  -- prod-w-01 (18 total: XS:3, S:5, M:5, L:3, XL:2)
  ('inv-01-xs', 'prod-w-01', 'XS', 3, 0, 0, 'AW-ZE-CK-01-XS', NOW()),
  ('inv-01-s',  'prod-w-01', 'S',  5, 0, 0, 'AW-ZE-CK-01-S',  NOW()),
  ('inv-01-m',  'prod-w-01', 'M',  5, 0, 0, 'AW-ZE-CK-01-M',  NOW()),
  ('inv-01-l',  'prod-w-01', 'L',  3, 0, 0, 'AW-ZE-CK-01-L',  NOW()),
  ('inv-01-xl', 'prod-w-01', 'XL', 2, 0, 0, 'AW-ZE-CK-01-XL', NOW()),

  -- prod-w-02 (12 total: XS:2, S:4, M:4, L:2)
  ('inv-02-xs', 'prod-w-02', 'XS', 2, 0, 0, 'AW-PS-MD-02-XS', NOW()),
  ('inv-02-s',  'prod-w-02', 'S',  4, 0, 0, 'AW-PS-MD-02-S',  NOW()),
  ('inv-02-m',  'prod-w-02', 'M',  4, 0, 0, 'AW-PS-MD-02-M',  NOW()),
  ('inv-02-l',  'prod-w-02', 'L',  2, 0, 0, 'AW-PS-MD-02-L',  NOW()),

  -- prod-w-03 (24 total: S:6, M:8, L:6, XL:4)
  ('inv-03-s',  'prod-w-03', 'S',  6, 0, 0, 'AW-HL-PB-03-S',  NOW()),
  ('inv-03-m',  'prod-w-03', 'M',  8, 0, 0, 'AW-HL-PB-03-M',  NOW()),
  ('inv-03-l',  'prod-w-03', 'L',  6, 0, 0, 'AW-HL-PB-03-L',  NOW()),
  ('inv-03-xl', 'prod-w-03', 'XL', 4, 0, 0, 'AW-HL-PB-03-XL', NOW()),

  -- prod-w-04 (15 total: XS:2, S:4, M:4, L:3, XL:2)
  ('inv-04-xs', 'prod-w-04', 'XS', 2, 0, 0, 'AW-WL-PT-04-XS', NOW()),
  ('inv-04-s',  'prod-w-04', 'S',  4, 0, 0, 'AW-WL-PT-04-S',  NOW()),
  ('inv-04-m',  'prod-w-04', 'M',  4, 0, 0, 'AW-WL-PT-04-M',  NOW()),
  ('inv-04-l',  'prod-w-04', 'L',  3, 0, 0, 'AW-WL-PT-04-L',  NOW()),
  ('inv-04-xl', 'prod-w-04', 'XL', 2, 0, 0, 'AW-WL-PT-04-XL', NOW()),

  -- prod-w-05 (4 total: XS:1, S:1, M:1, L:1)
  ('inv-05-xs', 'prod-w-05', 'XS', 1, 0, 0, 'AW-MS-WM-05-XS', NOW()),
  ('inv-05-s',  'prod-w-05', 'S',  1, 0, 0, 'AW-MS-WM-05-S',  NOW()),
  ('inv-05-m',  'prod-w-05', 'M',  1, 0, 0, 'AW-MS-WM-05-M',  NOW()),
  ('inv-05-l',  'prod-w-05', 'L',  1, 0, 0, 'AW-MS-WM-05-L',  NOW()),

  -- prod-w-06 (9 total: S:2, M:3, L:2, XL:2)
  ('inv-06-s',  'prod-w-06', 'S',  2, 0, 0, 'AW-RS-AN-06-S',  NOW()),
  ('inv-06-m',  'prod-w-06', 'M',  3, 0, 0, 'AW-RS-AN-06-M',  NOW()),
  ('inv-06-l',  'prod-w-06', 'L',  2, 0, 0, 'AW-RS-AN-06-L',  NOW()),
  ('inv-06-xl', 'prod-w-06', 'XL', 2, 0, 0, 'AW-RS-AN-06-XL', NOW()),

  -- prod-w-07 (11 total: XS:2, S:3, M:3, L:3)
  ('inv-07-xs', 'prod-w-07', 'XS', 2, 0, 0, 'AW-TD-WB-07-XS', NOW()),
  ('inv-07-s',  'prod-w-07', 'S',  3, 0, 0, 'AW-TD-WB-07-S',  NOW()),
  ('inv-07-m',  'prod-w-07', 'M',  3, 0, 0, 'AW-TD-WB-07-M',  NOW()),
  ('inv-07-l',  'prod-w-07', 'L',  3, 0, 0, 'AW-TD-WB-07-L',  NOW()),

  -- prod-w-08 (30 total: XS:5, S:8, M:8, L:5, XL:4)
  ('inv-08-xs', 'prod-w-08', 'XS', 5, 0, 0, 'AW-TM-SK-08-XS', NOW()),
  ('inv-08-s',  'prod-w-08', 'S',  8, 0, 0, 'AW-TM-SK-08-S',  NOW()),
  ('inv-08-m',  'prod-w-08', 'M',  8, 0, 0, 'AW-TM-SK-08-M',  NOW()),
  ('inv-08-l',  'prod-w-08', 'L',  5, 0, 0, 'AW-TM-SK-08-L',  NOW()),
  ('inv-08-xl', 'prod-w-08', 'XL', 4, 0, 0, 'AW-TM-SK-08-XL', NOW()),

  -- prod-w-09 (14 total: XS:3, S:4, M:4, L:3)
  ('inv-09-xs', 'prod-w-09', 'XS', 3, 0, 0, 'AW-DA-SM-09-XS', NOW()),
  ('inv-09-s',  'prod-w-09', 'S',  4, 0, 0, 'AW-DA-SM-09-S',  NOW()),
  ('inv-09-m',  'prod-w-09', 'M',  4, 0, 0, 'AW-DA-SM-09-M',  NOW()),
  ('inv-09-l',  'prod-w-09', 'L',  3, 0, 0, 'AW-DA-SM-09-L',  NOW()),

  -- prod-w-10 (0 total: OUT OF STOCK: S:0, M:0, L:0)
  ('inv-10-s',  'prod-w-10', 'S',  0, 0, 0, 'AW-OO-ET-10-S',  NOW()),
  ('inv-10-m',  'prod-w-10', 'M',  0, 0, 0, 'AW-OO-ET-10-M',  NOW()),
  ('inv-10-l',  'prod-w-10', 'L',  0, 0, 0, 'AW-OO-ET-10-L',  NOW())
ON CONFLICT (id) DO UPDATE SET
  quantity = EXCLUDED.quantity,
  reserved = EXCLUDED.reserved,
  committed = EXCLUDED.committed,
  sku = EXCLUDED.sku,
  updated_at = NOW();
