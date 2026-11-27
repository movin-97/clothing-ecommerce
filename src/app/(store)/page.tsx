import { getHomepageData } from '@/features/products/services/homepage-server';
import { HeroSection } from '@/components/storefront/home/HeroSection';
import { ShopByCategorySection } from '@/components/storefront/home/ShopByCategorySection';
import { NewArrivalsShowcase } from '@/components/storefront/home/NewArrivalsShowcase';
import { VarietyShowcaseSection } from '@/components/storefront/home/VarietyShowcaseSection';
import { CuratedCollectionsSection } from '@/components/storefront/home/CuratedCollectionsSection';
import { SelectedProductShowcase } from '@/components/storefront/home/SelectedProductShowcase';
import { CraftQualityStory } from '@/components/storefront/home/CraftQualityStory';
import { FinalShoppingCTA } from '@/components/storefront/home/FinalShoppingCTA';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const { banner, categories, collections, varieties, products, campaign } =
    await getHomepageData();

  const kurtiVarieties = varieties.filter(
    (v) => v.categorySlug.toLowerCase() === 'kurtis'
  );
  const kurtiSetVarieties = varieties.filter(
    (v) => v.categorySlug.toLowerCase() === 'kurti-sets'
  );

  const featuredKurti =
    products.find((p) => p.slug === 'printed-straight-kurti-pure-cotton') ??
    products.find((p) => p.categoryId.toLowerCase() === 'kurtis' && p.isFeatured) ??
    products.find((p) => p.categoryId.toLowerCase() === 'kurtis');

  const featuredSet =
    products.find((p) => p.slug === 'straight-kurta-pant-set-combed-cotton') ??
    products.find((p) => p.categoryId.toLowerCase() === 'kurti-sets' && p.isFeatured) ??
    products.find((p) => p.categoryId.toLowerCase() === 'kurti-sets');

  return (
    <div className="flex flex-col w-full bg-[#FBFBF9]">
      {/* 1. Premium Split Editorial Hero */}
      <HeroSection
        banner={banner}
        featuredKurtisProduct={featuredKurti}
        featuredSetProduct={featuredSet}
      />

      {/* 2. Shop by Category — Kurtis & Kurti Sets */}
      <ShopByCategorySection categories={categories} products={products} />

      {/* 3. New Arrivals */}
      <NewArrivalsShowcase products={products} />

      {/* 4. Featured Kurti Varieties */}
      <VarietyShowcaseSection
        eyebrow="Kurtis Collection"
        title="Featured Kurti Varieties"
        subtitle="Explore Printed Straight, Chikankari, A-Line, Short, and Anarkali Kurtis in breathable cotton and cotton modal weaves."
        exploreHref="/category/kurtis"
        exploreLabel="Explore All Kurtis"
        varieties={kurtiVarieties}
        products={products}
        surfaceTone="sand"
      />

      {/* 5. Featured Kurta Sets Varieties */}
      <VarietyShowcaseSection
        eyebrow="Coordinated Ensembles"
        title="Featured Kurta Sets Varieties"
        subtitle="Discover Straight Kurta + Pant, Palazzo, Anarkali, Embroidered 3-Piece, and Festive Sharara sets tailored for effortless styling."
        exploreHref="/category/kurti-sets"
        exploreLabel="Explore All Kurta Sets"
        varieties={kurtiSetVarieties}
        products={products}
        surfaceTone="ivory"
      />

      {/* 6. Curated Collections & Live Campaign */}
      <CuratedCollectionsSection collections={collections} campaign={campaign} />

      {/* 7. Selected Product Showcase */}
      <SelectedProductShowcase products={products} />

      {/* 8. Brand & Quality Story */}
      <CraftQualityStory />

      {/* 9. Final Shopping Call-to-Action */}
      <FinalShoppingCTA />
    </div>
  );
}
