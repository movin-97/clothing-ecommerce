'use client';

import React, { useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, ZoomIn } from 'lucide-react';

interface ProductGalleryProps {
  images: string[];
  productName: string;
}

export function ProductGallery({ images, productName }: ProductGalleryProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomPos, setZoomPos] = useState({ x: 50, y: 50 });

  const galleryImages = images && images.length > 0 ? images : [];

  if (galleryImages.length === 0) {
    return (
      <div className="flex aspect-[4/5] sm:aspect-[3/4] max-h-[580px] lg:max-h-[640px] w-full items-center justify-center border border-[#E8E5DF] bg-[#F4F1EA] text-center p-6">
        <div className="space-y-1">
          <p className="font-serif text-base text-[#141413]">Image Unavailable</p>
          <p className="text-xs text-[#706E6B]">
            Photography for {productName} has not been uploaded yet.
          </p>
        </div>
      </div>
    );
  }

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - left) / width) * 100;
    const y = ((e.clientY - top) / height) * 100;
    setZoomPos({ x, y });
  };

  const nextImage = () => {
    setActiveIndex((prev) => (prev + 1) % galleryImages.length);
  };

  const prevImage = () => {
    setActiveIndex((prev) => (prev - 1 + galleryImages.length) % galleryImages.length);
  };

  return (
    <div className="flex flex-col-reverse gap-4 lg:flex-row lg:gap-6">
      {/* Thumbnail Selector Column (Desktop & Tablet) */}
      {galleryImages.length > 1 && (
        <div className="flex lg:flex-col gap-2.5 overflow-x-auto lg:overflow-y-auto shrink-0 pb-2 lg:pb-0 scrollbar-none">
          {galleryImages.map((img, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`View image ${idx + 1} of ${productName}`}
              className={`relative aspect-[3/4] h-20 w-15 sm:h-24 sm:w-18 shrink-0 overflow-hidden border transition-all duration-200 ${
                activeIndex === idx
                  ? 'border-[#141413] ring-1 ring-[#141413]'
                  : 'border-[#E8E5DF] opacity-75 hover:opacity-100 hover:border-[#9E8975]'
              }`}
            >
              <Image
                src={img}
                alt={`${productName} thumbnail ${idx + 1}`}
                fill
                sizes="80px"
                className="object-contain object-center bg-[#F4F1EA] p-0.5"
              />
            </button>
          ))}
        </div>
      )}

      {/* Main Hero Image Display with Controlled Proportion */}
      <div className="relative flex-1 overflow-hidden bg-[#F4F1EA] border border-[#E8E5DF] max-h-[580px] lg:max-h-[640px] flex items-center justify-center">
        <div
          onMouseEnter={() => setIsZoomed(true)}
          onMouseLeave={() => setIsZoomed(false)}
          onMouseMove={handleMouseMove}
          className="relative aspect-[4/5] sm:aspect-[3/4] max-h-[580px] lg:max-h-[640px] w-full cursor-crosshair overflow-hidden"
        >
          <Image
            src={galleryImages[activeIndex]}
            alt={`${productName} - main view ${activeIndex + 1}`}
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 55vw"
            className={`object-contain object-center p-2 transition-transform duration-300 ease-out ${
              isZoomed ? 'motion-safe:lg:scale-[1.08]' : 'scale-100'
            }`}
            style={
              isZoomed
                ? {
                    transformOrigin: `${zoomPos.x}% ${zoomPos.y}%`,
                  }
                : undefined
            }
          />

          {/* Zoom hint badge (Desktop only) */}
          <div className="hidden lg:flex pointer-events-none absolute bottom-3 right-3 items-center gap-1.5 bg-[#FBFBF9]/85 backdrop-blur-xs px-2.5 py-1 text-[10px] uppercase tracking-[0.14em] text-[#141413] shadow-xs border border-[#E8E5DF]/60">
            <ZoomIn className="h-3 w-3 stroke-[1.5]" />
            <span>Hover to Zoom</span>
          </div>

          {/* Navigation Arrows for Multi-image */}
          {galleryImages.length > 1 && (
            <>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  prevImage();
                }}
                aria-label="Previous product image"
                className="absolute left-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-[#FBFBF9]/80 backdrop-blur-xs text-[#141413] shadow-xs hover:bg-[#FFFFFF] transition-colors"
              >
                <ChevronLeft className="h-4 w-4 stroke-[1.75]" />
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  nextImage();
                }}
                aria-label="Next product image"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-[#FBFBF9]/80 backdrop-blur-xs text-[#141413] shadow-xs hover:bg-[#FFFFFF] transition-colors"
              >
                <ChevronRight className="h-4 w-4 stroke-[1.75]" />
              </button>
            </>
          )}

          {/* Mobile Dot Indicators & Counter */}
          {galleryImages.length > 1 && (
            <div className="lg:hidden absolute bottom-3 inset-x-0 flex items-center justify-center gap-1.5 z-10 pointer-events-none">
              {galleryImages.map((_, idx) => (
                <span
                  key={idx}
                  className={`h-1.5 rounded-full transition-all duration-300 ${
                    activeIndex === idx
                      ? 'w-5 bg-[#141413]'
                      : 'w-1.5 bg-[#141413]/40'
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
