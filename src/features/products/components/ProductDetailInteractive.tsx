'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ProductGallery } from './ProductGallery';
import { ProductPurchaseForm } from './ProductPurchaseForm';
import { ProductDetailsAccordion } from './ProductDetailsAccordion';
import { ProductReviewsSection } from './ProductReviewsSection';
import { usePublicProduct } from '../hooks/use-storefront-product-page';
import {
  resolveColorGalleryImages,
  resolveDefaultColor,
} from '../utils/color-gallery';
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
  const productQuery = usePublicProduct(product, source);
  const currentProduct = productQuery.data?.product ?? product;
  const currentSource = productQuery.data?.source ?? source;
  const colorOptions: ProductColorOption[] =
    currentProduct.colors && currentProduct.colors.length > 0
      ? currentProduct.colors
      : currentProduct.colorName
        ? [
          {
            name: currentProduct.colorName,
            hex: currentProduct.colorHex || '#141413',
            sku: currentProduct.sku,
            sizes: currentProduct.availableSizes,
            images: currentProduct.images,
          },
        ]
        : [];

  const [selectedColor, setSelectedColor] = useState<ProductColorOption | null>(
    resolveDefaultColor(colorOptions)
  );
  const [activeTab, setActiveTab] = useState<PdpTab>('description');

  // Strict per-color isolation: never leak another color's photos when switching colors.
  const activeImages = resolveColorGalleryImages(
    selectedColor,
    colorOptions,
    currentProduct.images
  );

  const activeColorName = selectedColor?.name || currentProduct.colorName;
  const activeColorHex = selectedColor?.hex || currentProduct.colorHex;
  const activeSku = selectedColor?.sku || currentProduct.sku;

  const formatPrice = (amount: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(amount);

  return (
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-12 lg:gap-12 pb-14">
      {/* Left Column: Color-Synchronized Image Gallery */}
      <div className="lg:col-span-7">
        <ProductGallery
          key={activeColorName}
          images={activeImages}
          productName={`${currentProduct.name} (${activeColorName})`}
        />
      </div>


      {/* Right Column: Info, Active Variant Shade/SKU, Fabric, Purchase Controls */}
      <div className="lg:col-span-5 flex flex-col justify-start space-y-5 lg:pl-2">
        {/* Category & Variety Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          {currentSource === 'fallback' && (
            <span className="text-[10px] font-light text-[#706E6B] tracking-wider uppercase">
              Offline Preview
            </span>
          )}
        </div>

        {/* Product Title & Rating */}
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl lg:text-4xl font-normal tracking-tight text-[#141413] leading-snug">
            {currentProduct.name}
          </h1>

          {/* Rating & Review Count — always visible below the title */}
          <a
            href="#reviews-section"
            onClick={() => setActiveTab('reviews')}
            className="inline-flex items-center gap-1.5 text-xs text-[#706E6B] hover:text-[#141413] transition-colors pt-0.5"
            aria-label={`${currentProduct.reviewCount || 0} customer reviews`}
          >
            <div className="flex items-center text-amber-500 text-xl md:text-2xl">
              {[1, 2, 3, 4, 5].map((star) => (
                <span key={star}>
                  {star <= Math.round(currentProduct.rating || 0) ? '★' : '☆'}
                </span>
              ))}
            </div>
            {currentProduct.rating !== undefined && currentProduct.rating > 0 ? (
              <span className="font-medium text-[#141413]">
                {currentProduct.rating.toFixed(1)}
              </span>
            ) : null}
            <span className="text-[11px] underline">
              {currentProduct.reviewCount && currentProduct.reviewCount > 0
                ? `(${currentProduct.reviewCount} ${currentProduct.reviewCount === 1 ? 'review' : 'reviews'})`
                : '0 Reviews'}
            </span>
          </a>
        </div>

        {/* Price & GST Info */}
        <div className="flex items-baseline gap-3 pb-3 border-b border-[#E8E5DF]">
          <span className="font-sans text-xl sm:text-2xl font-medium tracking-tight tabular-nums text-[#141413]">
            {formatPrice(currentProduct.basePrice)}
          </span>
          {currentProduct.originalPrice && currentProduct.originalPrice > currentProduct.basePrice && (
            <>
              <span className="font-sans text-sm font-light text-[#706E6B] line-through tabular-nums">
                {formatPrice(currentProduct.originalPrice)}
              </span>
              {currentProduct.discountBadge && (
                <span className="bg-[#9E8975] px-2 py-0.5 text-[10px] font-medium tracking-wider text-white uppercase">
                  {currentProduct.discountBadge}
                </span>
              )}
            </>
          )}
          <span className="text-[11px] font-medium text-[#55534E] ml-auto">
            Inclusive of GST ({currentProduct.gstRate ?? (currentProduct.basePrice > 1000 ? 12 : 5)}%)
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
            {/* <span className="font-medium text-[#141413]">{activeColorName}</span> */}
          </div>

          {(currentProduct.fabric || currentProduct.details.fabric) && (
            <div className="flex items-center gap-1.5">
              <span className="text-[#706E6B] font-light">Fabric:</span>
              <span className="font-medium text-[#141413]">
                {currentProduct.fabric || currentProduct.details.fabric}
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

        {/* Color-Aware Purchase Controls */}
        <div className="pt-1">
          <ProductPurchaseForm
            product={currentProduct}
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
              className={`flex-1 sm:flex-none px-3 sm:px-5 py-3 min-h-[44px] text-xs font-medium tracking-[0.1em] uppercase transition-colors border-b-2 -mb-px cursor-pointer text-center ${activeTab === 'description'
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
              className={`flex-1 sm:flex-none px-3 sm:px-5 py-3 min-h-[44px] text-xs font-medium tracking-[0.1em] uppercase transition-colors border-b-2 -mb-px cursor-pointer text-center ${activeTab === 'reviews'
                ? 'border-[#141413] text-[#141413]'
                : 'border-transparent text-[#706E6B] hover:text-[#141413]'
                }`}
            >
              Reviews ({currentProduct.reviewCount ?? 0})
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
            <ProductDetailsAccordion product={currentProduct} />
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
              productId={currentProduct.id}
              productName={currentProduct.name}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
