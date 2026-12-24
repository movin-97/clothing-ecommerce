import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import type { CatalogCategory, CatalogProduct } from '@/features/products/types';

interface ShopByCategorySectionProps {
  categories: CatalogCategory[];
  products: CatalogProduct[];
}

export function ShopByCategorySection({
  categories,
  products,
}: ShopByCategorySectionProps) {
  const targetCategories = categories.slice(0, 2);
  if (targetCategories.length === 0) return null;

  return (
    <section className="bg-[#FBFBF9] py-10 sm:py-12 lg:py-14 border-b border-[#E8E5DF]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-6 sm:mb-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <span className="text-[10px] sm:text-[11px] font-medium tracking-[0.2em] text-[#9E8975] uppercase">
              Wardrobe Foundations
            </span>
            <h2 className="mt-1 font-serif text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight text-[#141413]">
              Shop by Category
            </h2>
          </div>
          <Link
            href="/categories"
            className="inline-flex items-center gap-1.5 text-xs font-medium tracking-[0.14em] text-[#141413] uppercase hover:text-[#9E8975] transition py-1"
          >
            <span>All Categories</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 lg:gap-7">
          {targetCategories.map((cat) => {
            const matching = products.filter(
              (p) => p.categoryId.toLowerCase() === cat.slug.toLowerCase()
            );
            const minPrice =
              matching.length > 0
                ? Math.min(...matching.map((p) => p.basePrice))
                : null;

            return (
              <Link
                key={cat.id}
                href={`/category/${cat.slug}`}
                className="group flex flex-col sm:grid sm:grid-cols-12 overflow-hidden bg-[#F4F1EA] border border-[#E8E5DF] transition hover:border-[#9E8975]"
              >
                <div className="w-full aspect-[4/3] sm:aspect-[3/4] sm:col-span-5 relative sm:min-h-[210px] overflow-hidden bg-[#E8E5DF]">
                  {cat.heroImage ? (
                    <Image
                      src={cat.heroImage}
                      alt={cat.name}
                      fill
                      sizes="(max-width: 640px) 100vw, (max-width: 768px) 42vw, 260px"
                      className="object-cover object-top transition-transform duration-700 ease-out group-hover:scale-105"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center bg-[#F4F1EA] text-[10px] uppercase tracking-widest text-[#9E8975]">
                      {cat.name}
                    </div>
                  )}
                </div>

                <div className="sm:col-span-7 flex flex-col justify-between p-4 sm:p-6">
                  <div className="space-y-2">
                    {(matching.length > 0 || minPrice !== null) && (
                      <div className="flex flex-wrap items-center gap-2">
                        {matching.length > 0 && (
                          <span className="bg-[#FBFBF9] border border-[#E8E5DF] px-2 py-0.5 text-[10px] font-medium tracking-[0.12em] uppercase text-[#55534E]">
                            {matching.length} {matching.length === 1 ? 'Product' : 'Products'}
                          </span>
                        )}
                        {minPrice !== null && (
                          <span className="text-[11px] font-medium text-[#5A1E2B]">
                            From ₹{minPrice}
                          </span>
                        )}
                      </div>
                    )}

                    <h3 className="font-serif text-2xl sm:text-3xl font-normal text-[#141413]">
                      {cat.name}
                    </h3>

                    {(cat.description || cat.headline) && (
                      <p className="text-xs sm:text-[13px] leading-relaxed text-[#55534E] line-clamp-3">
                        {cat.description || cat.headline}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 pt-3 border-t border-[#E8E5DF] flex items-center justify-between text-xs font-medium tracking-[0.14em] uppercase text-[#141413] group-hover:text-[#5A1E2B] transition">
                    <span>Shop {cat.name}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
