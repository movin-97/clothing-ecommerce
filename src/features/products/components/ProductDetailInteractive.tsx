'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ProductGallery } from './ProductGallery';
import { ProductPurchaseForm } from './ProductPurchaseForm';
import { ProductDetailsAccordion } from './ProductDetailsAccordion';
import { ProductReviewsSection } from './ProductReviewsSection';
import type { CatalogProduct, ProductColorOption } from '../types';

type PdpTab = 'description' | 'reviews';

interface ProductDetailInteractiveProps {
  product: CatalogProduct;
  source: 'database' | 'fallback' | 'firestore';
}

export function ProductDetailInteractive({
  product,
  source,
}: ProductDetailInteractiveProps) {
  const colorOptions: ProductColorOption[] =
    product.colors && product.colors.length > 0
      ? product.colors
      : product.colorName
      ? [
          {
            name: product.colorName,
            hex: product.colorHex || '#141413',
            sku: product.sku,
            sizes: product.availableSizes,
            images: product.images,
          },
        ]
      : [];

  const [selectedColor, setSelectedColor] = useState<ProductColorOption | null>(
    colorOptions[0] ?? null
  );
  const [activeTab, setActiveTab] = useState<PdpTab>('description');
  const [isDescExpanded, setIsDescExpanded] = useState(false);

  const activeImages =
    selectedColor?.images && selectedColor.images.length > 0
      ? selectedColor.images
      : product.images;

  const activeColorName = selectedColor?.name || product.colorName;
  const activeColorHex = selectedColor?.hex || product.colorHex;
  const activeSku = selectedColor?.sku || product.sku;

  const formatPrice = (amount: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12 pb-14">
      {/* Left Column: Color-Synchronized Image Gallery */}
      <div className="lg:col-span-7">
        <ProductGallery
          key={activeColorName}
          images={activeImages}
          productName={`${product.name} (${activeColorName})`}
        />
      </div>

      {/* Right Column: Info, Active Variant Shade/SKU, Fabric, Purchase Controls */}
      <div className="lg:col-span-5 flex flex-col justify-start space-y-5 lg:pl-2">
        {/* Category & Variety Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <Link
              href={`/category/${product.categoryId}`}
              className="text-[10px] sm:text-[11px] font-medium tracking-[0.2em] uppercase text-[#9E8975] hover:text-[#141413] transition-colors"
            >
              {product.categoryName}
            </Link>
            {product.varietySlug && product.varietyName && (
              <>
                <span className="text-[#9E8975]/60">/</span>
                <Link
                  href={`/category/${product.categoryId}?variety=${encodeURIComponent(
                    product.varietySlug
                  )}`}
                  className="text-[10px] sm:text-[11px] font-medium tracking-[0.16em] uppercase text-[#55534E] hover:text-[#141413] transition-colors"
                >
                  {product.varietyName}
                </Link>
              </>
            )}
          </div>
          {source === 'fallback' && (
            <span className="text-[10px] font-light text-[#706E6B] tracking-wider uppercase">
              Offline Preview
            </span>
          )}
        </div>

        {/* Product Title & Rating */}
        <div className="space-y-1">
          <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight text-[#141413] leading-snug">
            {product.name}
          </h1>

          {/* Rating & Review Count — always visible below the title */}
          <a
            href="#reviews-section"
            onClick={() => setActiveTab('reviews')}
            className="inline-flex items-center gap-1.5 text-xs text-[#706E6B] hover:text-[#141413] transition-colors pt-0.5"
            aria-label={`${product.reviewCount || 0} customer reviews`}
          >
            <div className="flex items-center text-amber-500 text-xs">
              {[1, 2, 3, 4, 5].map((star) => (
                <span key={star}>
                  {star <= Math.round(product.rating || 0) ? '★' : '☆'}
                </span>
              ))}
            </div>
            {product.rating !== undefined && product.rating > 0 ? (
              <span className="font-medium text-[#141413]">
                {product.rating.toFixed(1)}
              </span>
            ) : null}
            <span className="text-[11px] underline">
              {product.reviewCount && product.reviewCount > 0
                ? `(${product.reviewCount} ${product.reviewCount === 1 ? 'review' : 'reviews'})`
                : '0 Reviews'}
            </span>
          </a>
        </div>

        {/* Price & GST Info */}
        <div className="flex items-baseline gap-3 pb-3 border-b border-[#E8E5DF]">
          <span className="font-sans text-xl sm:text-2xl font-medium tracking-tight tabular-nums text-[#141413]">
            {formatPrice(product.basePrice)}
          </span>
          {product.originalPrice && product.originalPrice > product.basePrice && (
            <>
              <span className="font-sans text-sm font-light text-[#706E6B] line-through tabular-nums">
                {formatPrice(product.originalPrice)}
              </span>
              {product.discountBadge && (
                <span className="bg-[#9E8975] px-2 py-0.5 text-[10px] font-medium tracking-wider text-white uppercase">
                  {product.discountBadge}
                </span>
              )}
            </>
          )}
          <span className="text-[11px] font-medium text-[#55534E] ml-auto">
            Inclusive of GST ({product.gstRate ?? (product.basePrice > 1000 ? 12 : 5)}%)
          </span>
        </div>

        {/* Active Shade, SKU & Primary Fabric Badges */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-[#706E6B] font-light">Shade:</span>
            <span
              className="inline-block h-3.5 w-3.5 rounded-full border border-black/15 shadow-2xs"
              style={{ backgroundColor: activeColorHex }}
              aria-hidden="true"
            />
            <span className="font-medium text-[#141413]">{activeColorName}</span>
          </div>

          {(product.fabric || product.details.fabric) && (
            <div className="flex items-center gap-1.5">
              <span className="text-[#706E6B] font-light">Fabric:</span>
              <span className="font-medium text-[#141413]">
                {product.fabric || product.details.fabric}
              </span>
            </div>
          )}

          {activeSku && (
            <div className="flex items-center gap-1.5">
              <span className="text-[#706E6B] font-light">SKU:</span>
              <span className="font-mono text-[11px] text-[#141413]">
                {activeSku}
              </span>
            </div>
          )}
        </div>

        {/* Compact Description with Read More */}
        {product.description && (
          <div className="space-y-1">
            <p
              className={`text-xs sm:text-sm font-light text-[#55534E] leading-relaxed ${
                isDescExpanded ? '' : 'line-clamp-2'
              }`}
            >
              {product.description}
            </p>
            {product.description.length > 110 && (
              <button
                type="button"
                onClick={() => setIsDescExpanded((prev) => !prev)}
                className="text-xs font-medium text-[#141413] underline underline-offset-2 hover:text-[#9E8975] transition-colors cursor-pointer"
              >
                {isDescExpanded ? 'Show Less' : 'Read More'}
              </button>
            )}
          </div>
        )}

        {/* Color-Aware Purchase Controls */}
        <div className="pt-1">
          <ProductPurchaseForm
            product={product}
            selectedColorOption={selectedColor}
            onColorChange={setSelectedColor}
          />
        </div>

        {/* Description + Reviews Tabs */}
        <div className="pt-2 w-full min-w-0" id="reviews-section">
          {/* Tab List */}
          <div
            role="tablist"
            aria-label="Product information tabs"
            className="flex w-full border-b border-[#E8E5DF] mb-4"
          >
            <button
              role="tab"
              aria-selected={activeTab === 'description'}
              aria-controls="tab-panel-description"
              id="tab-description"
              type="button"
              onClick={() => setActiveTab('description')}
              className={`flex-1 sm:flex-none px-3 sm:px-5 py-3 min-h-[44px] text-xs font-medium tracking-[0.1em] uppercase transition-colors border-b-2 -mb-px cursor-pointer text-center ${
                activeTab === 'description'
                  ? 'border-[#141413] text-[#141413]'
                  : 'border-transparent text-[#706E6B] hover:text-[#141413]'
              }`}
            >
              Description
            </button>
            <button
              role="tab"
              aria-selected={activeTab === 'reviews'}
              aria-controls="tab-panel-reviews"
              id="tab-reviews"
              type="button"
              onClick={() => setActiveTab('reviews')}
              className={`flex-1 sm:flex-none px-3 sm:px-5 py-3 min-h-[44px] text-xs font-medium tracking-[0.1em] uppercase transition-colors border-b-2 -mb-px cursor-pointer text-center ${
                activeTab === 'reviews'
                  ? 'border-[#141413] text-[#141413]'
                  : 'border-transparent text-[#706E6B] hover:text-[#141413]'
              }`}
            >
              Reviews ({product.reviewCount ?? 0})
            </button>
          </div>

          {/* Description Tab Panel */}
          <div
            role="tabpanel"
            id="tab-panel-description"
            aria-labelledby="tab-description"
            hidden={activeTab !== 'description'}
            className="w-full min-w-0"
          >
            <ProductDetailsAccordion product={product} />
          </div>

          {/* Reviews Tab Panel */}
          <div
            role="tabpanel"
            id="tab-panel-reviews"
            aria-labelledby="tab-reviews"
            hidden={activeTab !== 'reviews'}
            className="w-full min-w-0"
          >
            <ProductReviewsSection
              productId={product.id}
              productName={product.name}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
