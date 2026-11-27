'use client';

import Link from 'next/link';
import Image from 'next/image';
import { useBusinessSettings } from '@/features/store-settings';

export function Footer() {
  const { storeName, tagline, logoUrl, supportEmail, supportPhone, address } =
    useBusinessSettings();

  return (
    <footer className="border-t border-[#E8E5DF] bg-[#F4F1EA] text-[#141413]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
        <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-5">
          {/* Column 1: Brand Statement */}
          <div className="lg:col-span-2 space-y-3">
            <div className="flex items-center gap-3">
              {logoUrl ? (
                <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-xs">
                  <Image
                    src={logoUrl}
                    alt={storeName}
                    fill
                    sizes="36px"
                    className="object-contain"
                  />
                </div>
              ) : null}
              <span className="font-serif text-xl sm:text-2xl font-medium tracking-[0.16em] text-[#141413] uppercase">
                {storeName.toUpperCase()}
              </span>
            </div>
            <p className="max-w-sm text-xs leading-relaxed text-[#55534E]">
              {tagline ||
                'Understated elegance and sculpted silhouettes crafted exclusively for modern women in fine natural fabrics.'}
            </p>
            <div className="pt-1 space-y-1 text-[11px] text-[#55534E]">
              <p className="font-medium text-[#141413]">
                <a href={`mailto:${supportEmail}`} className="hover:underline">
                  {supportEmail}
                </a>
                <span className="mx-2 text-[#9E8975]">•</span>
                <a href={`tel:${supportPhone}`} className="hover:underline">
                  {supportPhone}
                </a>
              </p>
              {address && <p className="text-[11px] text-[#706E6B]">{address}</p>}
            </div>
          </div>

          {/* Column 2: Women's Collections */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold tracking-[0.16em] text-[#141413] uppercase">
              Collections
            </h3>
            <ul className="space-y-2 text-xs text-[#55534E]">
              <li>
                <Link href="/collections/new-arrivals" className="hover:text-[#141413] transition">
                  New Arrivals
                </Link>
              </li>
              <li>
                <Link href="/category/kurtis" className="hover:text-[#141413] transition">
                  Kurtis
                </Link>
              </li>
              <li>
                <Link href="/category/kurti-sets" className="hover:text-[#141413] transition">
                  Kurti Sets
                </Link>
              </li>
              <li>
                <Link href="/collections" className="hover:text-[#141413] transition">
                  Collections
                </Link>
              </li>
              <li>
                <Link href="/products" className="hover:text-[#141413] transition">
                  All Products
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 3: Client Care */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold tracking-[0.16em] text-[#141413] uppercase">
              Client Care
            </h3>
            <ul className="space-y-2 text-xs text-[#55534E]">
              <li>
                <Link href="/shipping" className="hover:text-[#141413] transition">
                  Shipping &amp; Delivery
                </Link>
              </li>
              <li>
                <Link href="/returns" className="hover:text-[#141413] transition">
                  Returns &amp; Exchanges
                </Link>
              </li>
              <li>
                <Link href="/size-guide" className="hover:text-[#141413] transition">
                  Women&apos;s Size Guide (XS–XXL)
                </Link>
              </li>
              <li>
                <Link href="/garment-care" className="hover:text-[#141413] transition">
                  Fabric &amp; Care Guide
                </Link>
              </li>
              <li>
                <Link href="/orders" className="hover:text-[#141413] transition">
                  Track Your Order
                </Link>
              </li>
              <li>
                <Link href="/contact" className="hover:text-[#141413] transition">
                  Contact Concierge
                </Link>
              </li>
            </ul>
          </div>

          {/* Column 4: Information & Legal */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold tracking-[0.16em] text-[#141413] uppercase">
              Information
            </h3>
            <ul className="space-y-2 text-xs text-[#55534E]">
              <li>
                <Link href="/about" className="hover:text-[#141413] transition">
                  Our Story
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-[#141413] transition">
                  Privacy Policy (DPDP Act)
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-[#141413] transition">
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link href="/admin" className="text-[#9E8975] font-medium hover:text-[#141413] transition">
                  Staff Portal
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar: Payment, Compliance & Copyright */}
        <div className="mt-12 sm:mt-16 border-t border-[#E8E5DF] pt-6 flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
          <div className="flex flex-col sm:flex-row items-center gap-1.5 sm:gap-3 text-xs text-[#55534E]">
            <span>&copy; {new Date().getFullYear()} {storeName}. All rights reserved.</span>
            <span className="hidden sm:inline text-[#9E8975]/60" aria-hidden="true">•</span>
            <span>All prices inclusive of applicable GST</span>
          </div>

          <div className="flex flex-wrap items-center justify-center md:justify-end gap-x-3 gap-y-1 text-[10px] sm:text-[11px] tracking-wider text-[#55534E] uppercase font-medium">
            <span className="whitespace-nowrap">Encrypted Razorpay Checkout</span>
            <span className="text-[#9E8975]/60" aria-hidden="true">•</span>
            <span className="whitespace-nowrap">Pan-India Delivery</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
