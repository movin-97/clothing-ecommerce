'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { Search, User, Heart, ShoppingBag, X } from 'lucide-react';
import { Navigation } from './Navigation';
import { MobileNavigation } from './MobileNavigation';
import { useCart } from '@/features/cart';
import { useWishlist } from '@/features/wishlist';
import { useAuth } from '@/features/authentication';
import { useBusinessSettings } from '@/features/store-settings';

export function Header() {
  const router = useRouter();
  const { itemCount: cartCount } = useCart();
  const { itemCount: wishlistCount } = useWishlist();
  const { user } = useAuth();
  const { storeName, logoUrl } = useBusinessSettings();
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isSearchOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isSearchOpen]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setIsSearchOpen(false);
      router.push(`/search?q=${encodeURIComponent(searchQuery)}`);
    }
  };

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#E8E5DF] bg-[#FBFBF9]/95 backdrop-blur-md transition-all">
      {/* ===================== MOBILE / TABLET (< lg) BALANCED 3-ZONE LAYOUT ===================== */}
      <div className="flex lg:hidden h-[60px] sm:h-16 w-full max-w-7xl mx-auto items-center justify-between px-2.5 sm:px-6 relative gap-1">
        {/* MOBILE LEFT: Hamburger Menu */}
        <div className="flex items-center justify-start shrink-0 z-10">
          <MobileNavigation onOpenChange={(open) => { if (open) setIsSearchOpen(false); }} />
        </div>

        {/* MOBILE CENTER: Brand Wordmark with prominent initials, zero overlap */}
        <div className="flex-1 flex items-center justify-center text-center px-1 min-w-0">
          <Link
            href="/"
            className="group flex items-center gap-1.5 tracking-tight py-1 min-w-0 max-w-full"
            aria-label={`${storeName} Homepage`}
          >
            {logoUrl ? (
              <div className="relative h-6 w-6 sm:h-8 sm:w-8 shrink-0 overflow-hidden rounded-xs">
                <Image
                  src={logoUrl}
                  alt={storeName}
                  fill
                  sizes="32px"
                  className="object-contain"
                />
              </div>
            ) : null}
            <span className="font-serif text-[14px] min-[375px]:text-[15px] sm:text-lg font-medium tracking-[0.04em] sm:tracking-[0.08em] text-[#141413] leading-none transition-colors group-hover:text-[#9E8975] truncate">
              {storeName.toLowerCase() === 'elavin fashion hub' ? (
                <>
                  <span className="min-[420px]:hidden font-semibold tracking-[0.14em]">EFH</span>
                  <span className="hidden min-[420px]:inline">
                    <span className="text-[16px] sm:text-xl font-semibold">E</span>lavin{' '}
                    <span className="text-[16px] sm:text-xl font-semibold">F</span>ashion{' '}
                    <span className="text-[16px] sm:text-xl font-semibold">H</span>ub
                  </span>
                </>
              ) : (
                storeName.toUpperCase()
              )}
            </span>
          </Link>
        </div>

        {/* MOBILE RIGHT: Search, Profile/Login, Wishlist, Bag with 44px vertical tap targets */}
        <div className="flex items-center justify-end shrink-0 z-10 gap-0.5 sm:gap-1">
          {/* Mobile Search Toggle */}
          <button
            type="button"
            onClick={() => setIsSearchOpen(!isSearchOpen)}
            className="flex h-11 w-9 min-[375px]:w-10 sm:w-11 items-center justify-center text-[#141413] hover:text-[#9E8975] active:scale-95 transition cursor-pointer"
            aria-label="Search catalog"
            aria-expanded={isSearchOpen}
          >
            {isSearchOpen ? (
              <X className="h-[21px] w-[21px] stroke-[1.6]" />
            ) : (
              <Search className="h-[21px] w-[21px] stroke-[1.6]" />
            )}
          </button>

          {/* Mobile Profile / Login Link */}
          <Link
            href={user ? '/account' : '/login'}
            className="flex h-11 w-9 min-[375px]:w-10 sm:w-11 items-center justify-center text-[#141413] hover:text-[#9E8975] active:scale-95 transition"
            aria-label={user ? 'Customer account' : 'Sign in'}
          >
            <User className="h-[21px] w-[21px] stroke-[1.6]" />
          </Link>

          {/* Mobile Wishlist Link (Standalone Page) */}
          <Link
            href="/wishlist"
            className="relative flex h-11 w-9 min-[375px]:w-10 sm:w-11 items-center justify-center text-[#141413] hover:text-[#9E8975] active:scale-95 transition"
            aria-label={`Saved items wishlist with ${wishlistCount} items`}
          >
            <Heart className="h-[21px] w-[21px] stroke-[1.6]" />
            {wishlistCount > 0 && (
              <span className="absolute top-1.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#141413] text-[8px] font-medium text-white ring-1 ring-[#FBFBF9] leading-none">
                {wishlistCount > 99 ? '99+' : wishlistCount}
              </span>
            )}
          </Link>

          {/* Mobile Shopping Bag Direct Link (No Drawer) */}
          <Link
            href="/bag"
            className="relative flex h-11 w-9 min-[375px]:w-10 sm:w-11 items-center justify-center text-[#141413] hover:text-[#9E8975] active:scale-95 transition"
            aria-label={`Shopping bag with ${cartCount} items`}
          >
            <ShoppingBag className="h-[21px] w-[21px] stroke-[1.6]" />
            {cartCount > 0 && (
              <span className="absolute top-1.5 right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#9E8975] text-[8px] font-medium text-white ring-1 ring-[#FBFBF9] leading-none">
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* ===================== DESKTOP (>= lg) 3-REGION CSS GRID LAYOUT ===================== */}
      {/* Grid: Left (auto), Center (minmax(0, 1fr)), Right (auto) */}
      <div className="hidden lg:grid w-full max-w-7xl mx-auto h-18 px-6 lg:px-8 grid-cols-[auto_minmax(0,1fr)_auto] items-center">
        {/* DESKTOP LEFT REGION: Brand Identity Wordmark */}
        <div className="flex items-center justify-start pr-6 xl:pr-10 shrink-0">
          <Link
            href="/"
            className="group flex items-center gap-2.5 tracking-tight"
            aria-label={`${storeName} Homepage`}
          >
            {logoUrl ? (
              <div className="relative h-8 w-8 shrink-0 overflow-hidden rounded-xs">
                <Image
                  src={logoUrl}
                  alt={storeName}
                  fill
                  sizes="32px"
                  className="object-contain"
                />
              </div>
            ) : null}
            <span className="font-serif text-lg xl:text-xl font-medium tracking-[0.16em] text-[#141413] uppercase transition-colors group-hover:text-[#9E8975]">
              {storeName.toUpperCase()}
            </span>
          </Link>
        </div>

        {/* DESKTOP CENTER REGION: Primary 4-Item Navigation or Search */}
        <div className="flex items-center justify-center px-4 xl:px-8 min-w-0">
          {!isSearchOpen ? (
            <Navigation />
          ) : (
            <div className="w-full max-w-md animate-in fade-in duration-200">
              <form onSubmit={handleSearchSubmit} className="relative w-full">
                <input
                  ref={searchInputRef}
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search dresses, kurtas, collections..."
                  className="w-full border-b border-[#141413] bg-transparent py-1.5 pl-2 pr-8 text-xs font-light text-[#141413] placeholder-[#706E6B] focus:outline-hidden"
                />
                <button
                  type="button"
                  onClick={() => {
                    setIsSearchOpen(false);
                    setSearchQuery('');
                  }}
                  className="absolute right-1 top-1/2 -translate-y-1/2 text-[#706E6B] hover:text-[#141413]"
                  aria-label="Close search"
                >
                  <X className="h-3.5 w-3.5 stroke-[1.5]" />
                </button>
              </form>
            </div>
          )}
        </div>

        {/* DESKTOP RIGHT REGION: Utility Action Controls */}
        <div className="flex items-center justify-end gap-1.5 xl:gap-2.5 pl-6 xl:pl-10 shrink-0">
          {/* Desktop Search Toggle */}
          <button
            type="button"
            onClick={() => setIsSearchOpen(!isSearchOpen)}
            className="flex h-10 w-10 items-center justify-center text-[#141413] hover:text-[#9E8975] transition"
            aria-label="Search catalog"
            aria-expanded={isSearchOpen}
          >
            {isSearchOpen ? (
              <X className="h-[18px] w-[18px] stroke-[1.4]" />
            ) : (
              <Search className="h-[18px] w-[18px] stroke-[1.4]" />
            )}
          </button>

          {/* Desktop Account Profile / Login */}
          <Link
            href={user ? '/account' : '/login'}
            className="flex h-10 w-10 items-center justify-center text-[#141413] hover:text-[#9E8975] transition"
            aria-label={user ? 'Customer account' : 'Sign in'}
          >
            <User className="h-[18px] w-[18px] stroke-[1.4]" />
          </Link>

          {/* Desktop Wishlist Link (Standalone Page) */}
          <Link
            href="/wishlist"
            className="relative flex h-10 w-10 items-center justify-center text-[#141413] hover:text-[#9E8975] transition"
            aria-label={`Saved items wishlist with ${wishlistCount} items`}
          >
            <Heart className="h-[18px] w-[18px] stroke-[1.4]" />
            {wishlistCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#141413] text-[8px] font-medium text-white">
                {wishlistCount > 99 ? '99+' : wishlistCount}
              </span>
            )}
          </Link>

          {/* Desktop Shopping Bag Direct Link (No Drawer) */}
          <Link
            href="/bag"
            className="relative flex h-10 w-10 items-center justify-center text-[#141413] hover:text-[#9E8975] transition"
            aria-label={`Shopping bag with ${cartCount} items`}
          >
            <ShoppingBag className="h-[18px] w-[18px] stroke-[1.4]" />
            {cartCount > 0 && (
              <span className="absolute top-1.5 right-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#9E8975] text-[8px] font-medium text-white">
                {cartCount > 99 ? '99+' : cartCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Mobile Expandable Search Dropdown (Solid background, no transparency) */}
      {isSearchOpen && (
        <div className="lg:hidden border-t border-[#E8E5DF] bg-[#FBFBF9] px-4 py-2.5 shadow-md animate-in fade-in slide-in-from-top-1 duration-150">
          <form onSubmit={handleSearchSubmit} className="relative flex items-center">
            <input
              ref={searchInputRef}
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search dresses, kurtas, collections..."
              className="w-full border border-[#E8E5DF] bg-white py-2 pl-9 pr-8 text-xs text-[#141413] placeholder-[#706E6B] focus:border-[#141413] focus:outline-hidden"
            />
            <Search className="absolute left-2.5 h-3.5 w-3.5 text-[#706E6B] pointer-events-none stroke-[1.5]" />
            <button
              type="button"
              onClick={() => {
                setIsSearchOpen(false);
                setSearchQuery('');
              }}
              className="absolute right-2.5 text-[#706E6B] hover:text-[#141413] p-1"
              aria-label="Clear search"
            >
              <X className="h-3.5 w-3.5 stroke-[1.5]" />
            </button>
          </form>
        </div>
      )}
    </header>
  );
}
