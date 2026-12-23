'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useBusinessSettings } from '@/features/store-settings';

export function Footer() {
  const { storeName, tagline, logoUrl, supportEmail, supportPhone, address } =
    useBusinessSettings();

  return (
    <footer className="border-t border-[#E8E5DF] bg-[#F4F1EA] text-[#141413]">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-12">
          {/* Brand Column (5 cols on lg) */}
          <div className="lg:col-span-5 space-y-4">
            {(logoUrl || storeName) && (
              <div className="flex items-center gap-4">
                {logoUrl ? (
                  <div className="relative h-14 w-auto min-w-[56px] max-w-[200px] sm:h-16 sm:min-w-[64px] sm:max-w-[220px] shrink-0 overflow-hidden rounded-xs bg-white border border-[#E8E5DF] px-1.5 py-1">
                    <Image
                      src={logoUrl}
                      alt={storeName || 'Store logo'}
                      width={220}
                      height={64}
                      sizes="220px"
                      unoptimized={logoUrl.toLowerCase().split('?')[0].endsWith('.svg')}
                      className="h-full w-auto max-w-full object-contain object-center"
                    />
                  </div>
                ) : null}
                {storeName ? (
                  <span className="font-serif text-2xl sm:text-[26px] font-medium tracking-[0.14em] text-[#141413] uppercase leading-tight">
                    {storeName.toUpperCase()}
                  </span>
                ) : null}
              </div>
            )}

            <p className="max-w-md text-xs leading-relaxed text-[#55534E]">
              {tagline ||
                'Exclusive women’s Kurtis and coordinated Kurti Sets crafted in pure cotton, cotton modal, cambric, viscose, and lightweight georgette.'}
            </p>

            <div className="space-y-1 text-xs text-[#55534E]">
              <p className="font-medium text-[#141413] flex flex-col justify-start gap-x-2 gap-y-1">
                <a href={`mailto:${supportEmail}`} className="hover:underline py-0.5">
                  {supportEmail}
                </a>
                <a href={`tel:${supportPhone}`} className="hover:underline py-0.5">
                  {supportPhone}
                </a>
              </p>
              {address && <p className="text-[11px] text-[#706E6B]">{address}</p>}
            </div>
          </div>

          {/* Shop Column (2 cols) */}
          <div className="lg:col-span-2 space-y-2.5">
            <h3 className="text-[11px] font-semibold tracking-[0.16em] text-[#141413] uppercase">
              Shop Catalog
            </h3>
            <ul className="space-y-1.5 text-xs text-[#55534E]">
              <li>
                <Link href="/collections/new-arrivals" className="inline-block py-1 hover:text-[#141413] transition">
                  New Arrivals
                </Link>
              </li>
              <li>
                <Link href="/category/kurtis" className="inline-block py-1 hover:text-[#141413] transition">
                  Kurtis
                </Link>
              </li>
              <li>
                <Link href="/category/kurti-sets" className="inline-block py-1 hover:text-[#141413] transition">
                  Kurta Sets
                </Link>
              </li>
              <li>
                <Link href="/collections" className="inline-block py-1 hover:text-[#141413] transition">
                  Collections
                </Link>
              </li>
              <li>
                <Link href="/products" className="inline-block py-1 hover:text-[#141413] transition">
                  All Products
                </Link>
              </li>
            </ul>
          </div>

          {/* Client Care Column (3 cols) */}
          <div className="lg:col-span-3 space-y-2.5">
            <h3 className="text-[11px] font-semibold tracking-[0.16em] text-[#141413] uppercase">
              Client Care
            </h3>
            <ul className="space-y-1.5 text-xs text-[#55534E]">
              <li>
                <Link href="/size-guide" className="inline-block py-1 hover:text-[#141413] transition">
                  Women&apos;s Size Guide (XS–XXL)
                </Link>
              </li>
              <li>
                <Link href="/shipping" className="inline-block py-1 hover:text-[#141413] transition">
                  Shipping &amp; Delivery
                </Link>
              </li>
              <li>
                <Link href="/returns" className="inline-block py-1 hover:text-[#141413] transition">
                  Defect Returns &amp; Size Exchanges
                </Link>
              </li>
              <li>
                <Link href="/garment-care" className="inline-block py-1 hover:text-[#141413] transition">
                  Fabric &amp; Care Guide
                </Link>
              </li>
              <li>
                <Link href="/orders" className="inline-block py-1 hover:text-[#141413] transition">
                  Track Your Order
                </Link>
              </li>
            </ul>
          </div>

          {/* House & Legal Column (2 cols) */}
          <div className="lg:col-span-2 space-y-2.5">
            <h3 className="text-[11px] font-semibold tracking-[0.16em] text-[#141413] uppercase">
              Maison
            </h3>
            <ul className="space-y-1.5 text-xs text-[#55534E]">
              <li>
                <Link href="/about" className="inline-block py-1 hover:text-[#141413] transition">
                  Our Story
                </Link>
              </li>
              <li>
                <Link href="/contact" className="inline-block py-1 hover:text-[#141413] transition">
                  Contact Concierge
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="inline-block py-1 hover:text-[#141413] transition">
                  Privacy Policy (DPDP)
                </Link>
              </li>
              <li>
                <Link href="/terms" className="inline-block py-1 hover:text-[#141413] transition">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/admin" className="inline-block py-1 text-[#9E8975] font-medium hover:text-[#141413] transition">
                  Staff Portal
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Trust & Compliance Strip */}
        <div className="mt-10 border-t border-[#E8E5DF] pt-5 flex flex-col md:flex-row items-center justify-between gap-3 text-center md:text-left">
          <div className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 text-[11px] text-[#55534E]">
            <span>
              &copy; {new Date().getFullYear()}
              {storeName ? ` ${storeName}.` : ''} All rights reserved.
            </span>
            <span className="hidden sm:inline text-[#9E8975]/70" aria-hidden="true">•</span>
            <span>All prices in INR inclusive of GST</span>
          </div>

          <div className="flex flex-wrap items-center justify-center md:justify-end gap-x-3 gap-y-1 text-[10px] tracking-[0.14em] text-[#55534E] uppercase font-medium">
            <span>Razorpay Secured Payments</span>
            <span className="hidden md:inline text-[#9E8975]/70" aria-hidden="true">•</span>
            <span>Pan-India Shipping</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
