'use client';

import { useState, useEffect, useRef, useCallback, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Menu, X, ChevronRight, Search, Heart, User, ShoppingBag } from 'lucide-react';
import { PRIMARY_NAVIGATION, DRAWER_BOTTOM_LINKS } from '@/config/navigation';
import { useCart } from '@/features/cart';
import { useWishlist } from '@/features/wishlist';
import { useBusinessSettings } from '@/features/store-settings';

const emptySubscribe = () => () => {};
function useIsClient() {
  return useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
}

interface MobileNavigationProps {
  onOpenChange?: (open: boolean) => void;
}

export function MobileNavigation({ onOpenChange }: MobileNavigationProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const isClient = useIsClient();
  const { itemCount: cartCount } = useCart();
  const { itemCount: wishlistCount } = useWishlist();
  const { storeName } = useBusinessSettings();
  const [expandedCategory, setExpandedCategory] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const triggerButtonRef = useRef<HTMLButtonElement>(null);

  // Sync open state with parent if callback provided
  const handleSetOpen = useCallback((open: boolean) => {
    setIsOpen(open);
    if (onOpenChange) onOpenChange(open);
  }, [onOpenChange]);

  // Keyboard navigation (Escape key closes drawer) & Focus management
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        handleSetOpen(false);
        triggerButtonRef.current?.focus();
      }
    };

    if (isOpen) {
      window.addEventListener('keydown', handleKeyDown);
      // Focus close button when drawer opens
      setTimeout(() => {
        closeButtonRef.current?.focus();
      }, 50);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, handleSetOpen]);

  // Lock body and html scroll when mobile drawer is open
  useEffect(() => {
    if (isOpen) {
      const originalBodyOverflow = document.body.style.overflow;
      const originalHtmlOverflow = document.documentElement.style.overflow;
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';

      return () => {
        document.body.style.overflow = originalBodyOverflow;
        document.documentElement.style.overflow = originalHtmlOverflow;
      };
    }
  }, [isOpen]);

  const toggleCategory = (label: string) => {
    setExpandedCategory(expandedCategory === label ? null : label);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      handleSetOpen(false);
      router.push(`/search?q=${encodeURIComponent(searchQuery)}`);
    }
  };

  return (
    <div className="lg:hidden flex items-center">
      {/* Mobile Hamburger Trigger Button */}
      <button
        ref={triggerButtonRef}
        type="button"
        onClick={() => handleSetOpen(true)}
        className="flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center text-[#141413] hover:text-[#9E8975] active:scale-95 transition -ml-1.5 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#141413]"
        aria-label="Open navigation menu"
        aria-expanded={isOpen}
      >
        <Menu className="h-5 w-5 stroke-[1.5]" />
      </button>

      {/* React Portal mounting directly to body to bypass all header/layout stacking contexts */}
      {isClient && isOpen && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Menu"
          className="fixed inset-0 z-[100]"
        >
          {/* Backdrop: Solid dark dimming overlay covering 100% of the viewport */}
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs transition-opacity duration-300"
            onClick={() => {
              handleSetOpen(false);
              triggerButtonRef.current?.focus();
            }}
            aria-hidden="true"
          />

          {/* Drawer: 100% solid, fully opaque ivory background (#FBFBF9) with no gaps or transparency */}
          <div
            className="fixed inset-y-0 left-0 z-[101] flex w-[85%] max-w-xs sm:max-w-sm flex-col bg-[#FBFBF9] shadow-2xl animate-in slide-in-from-left duration-300 ease-out border-r border-[#E8E5DF] h-full"
          >
            {/* 1. Drawer Header: Brand identity & Close button */}
            <div className="flex h-14 sm:h-16 items-center justify-between border-b border-[#E8E5DF] px-5 bg-[#FBFBF9] shrink-0">
              <Link
                href="/"
                onClick={() => handleSetOpen(false)}
                className="flex items-center tracking-tight"
                aria-label={`${storeName} Home`}
              >
                <span className="font-serif text-base sm:text-lg font-medium tracking-[0.14em] text-[#141413] uppercase">
                  {storeName.toUpperCase()}
                </span>
              </Link>

              <button
                ref={closeButtonRef}
                type="button"
                onClick={() => {
                  handleSetOpen(false);
                  triggerButtonRef.current?.focus();
                }}
                className="flex h-9 w-9 items-center justify-center rounded-full text-[#141413] hover:text-[#9E8975] hover:bg-[#F4F1EA] active:scale-95 transition -mr-1 focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#141413]"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4 stroke-[1.5]" />
              </button>
            </div>

            {/* 2. Compact Search Section */}
            <div className="border-b border-[#E8E5DF] p-3.5 bg-[#F4F1EA] shrink-0">
              <form onSubmit={handleSearchSubmit} className="relative flex items-center">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search kurtis, kurti sets, fabrics..."
                  className="w-full border border-[#E8E5DF] bg-[#FBFBF9] py-2 pl-9 pr-3 text-xs text-[#141413] placeholder-[#706E6B] focus:border-[#141413] focus:outline-hidden transition"
                />
                <Search className="absolute left-2.5 h-3.5 w-3.5 text-[#706E6B] pointer-events-none stroke-[1.5]" />
              </form>
            </div>

            {/* 3. Scrollable Category Navigation - Single Source of Truth */}
            <nav className="flex-1 min-h-0 overflow-y-auto px-5 py-4 space-y-1 bg-[#FBFBF9]">
              {PRIMARY_NAVIGATION.map((item) => {
                const hasSubcategories = Boolean(item.subcategories && item.subcategories.length > 0);
                const isExpanded = expandedCategory === item.label;

                return (
                  <div key={item.label} className="border-b border-[#E8E5DF]/50 py-1">
                    <div className="flex items-center justify-between min-h-[46px]">
                      <Link
                        href={item.href}
                        onClick={() => handleSetOpen(false)}
                        className="flex-1 py-2 text-xs font-medium tracking-[0.16em] uppercase text-[#141413] hover:text-[#9E8975] active:text-[#9E8975] transition"
                      >
                        <span>{item.label}</span>
                        {item.badge && (
                          <span className="ml-2 bg-[#141413] px-1.5 py-0.5 text-[8px] font-semibold text-white uppercase tracking-wider">
                            {item.badge}
                          </span>
                        )}
                      </Link>

                      {hasSubcategories && (
                        <button
                          type="button"
                          onClick={() => toggleCategory(item.label)}
                          className="flex h-10 w-10 items-center justify-center text-[#706E6B] hover:text-[#141413] active:scale-95 transition"
                          aria-label={`Toggle ${item.label} subcategories`}
                          aria-expanded={isExpanded}
                        >
                          <ChevronRight
                            className={`h-4 w-4 transition-transform duration-200 ${
                              isExpanded ? 'rotate-90 text-[#141413]' : ''
                            }`}
                          />
                        </button>
                      )}
                    </div>

                    {/* Subcategories Accordion */}
                    {hasSubcategories && isExpanded && (
                      <div className="pl-4 pb-2 pt-1 space-y-2 border-l border-[#9E8975]/30 ml-2 animate-in fade-in duration-150">
                        {item.subcategories?.map((sub) => (
                          <Link
                            key={sub.title}
                            href={sub.href}
                            onClick={() => handleSetOpen(false)}
                            className={`block py-1 text-xs transition-colors ${
                              sub.featured
                                ? 'font-medium tracking-wide text-[#141413] hover:text-[#9E8975]'
                                : 'font-light text-[#706E6B] hover:text-[#141413]'
                            }`}
                          >
                            {sub.title}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>

            {/* 4. Drawer Utility Footer - Rebuilt with a strict 3-column grid layout */}
            <div className="border-t border-[#E8E5DF] bg-[#F4F1EA] p-4 shrink-0 space-y-3">
              {/* Row 1: Primary Actions (Account, Wishlist, Bag) in a strict 3-column grid */}
              <div className="grid grid-cols-3 gap-2 w-full">
                {/* Account */}
                <Link
                  href="/account"
                  onClick={() => handleSetOpen(false)}
                  className="flex flex-col items-center justify-center py-2 px-1 rounded-sm hover:bg-[#E8E5DF]/60 active:bg-[#E8E5DF] transition-colors group min-h-[48px]"
                  aria-label="Customer Account"
                >
                  <User className="h-4 w-4 stroke-[1.5] text-[#141413] group-hover:text-[#9E8975] transition-colors mb-1.5" />
                  <span className="text-[10.5px] sm:text-[11px] font-medium tracking-[0.14em] uppercase text-[#141413] whitespace-nowrap">
                    Account
                  </span>
                </Link>

                {/* Wishlist */}
                <Link
                  href="/account/wishlist"
                  onClick={() => handleSetOpen(false)}
                  className="flex flex-col items-center justify-center py-2 px-1 rounded-sm hover:bg-[#E8E5DF]/60 active:bg-[#E8E5DF] transition-colors group min-h-[48px]"
                  aria-label={`Wishlist (${wishlistCount} items)`}
                >
                  <div className="relative mb-1.5">
                    <Heart className="h-4 w-4 stroke-[1.5] text-[#141413] group-hover:text-[#9E8975] transition-colors" />
                    {wishlistCount > 0 && (
                      <span className="absolute -top-1 -right-2.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#141413] text-[8px] font-semibold text-white leading-none">
                        {wishlistCount > 99 ? '99+' : wishlistCount}
                      </span>
                    )}
                  </div>
                  <span className="text-[10.5px] sm:text-[11px] font-medium tracking-[0.14em] uppercase text-[#141413] whitespace-nowrap">
                    Wishlist
                  </span>
                </Link>

                {/* Bag */}
                <Link
                  href="/bag"
                  onClick={() => handleSetOpen(false)}
                  className="flex flex-col items-center justify-center py-2 px-1 rounded-sm hover:bg-[#E8E5DF]/60 active:bg-[#E8E5DF] transition-colors group min-h-[48px]"
                  aria-label={`Shopping Bag (${cartCount} items)`}
                >
                  <div className="relative mb-1.5">
                    <ShoppingBag className="h-4 w-4 stroke-[1.5] text-[#141413] group-hover:text-[#9E8975] transition-colors" />
                    {cartCount > 0 && (
                      <span className="absolute -top-1 -right-2.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-[#9E8975] text-[8px] font-semibold text-white leading-none">
                        {cartCount > 99 ? '99+' : cartCount}
                      </span>
                    )}
                  </div>
                  <span className="text-[10.5px] sm:text-[11px] font-medium tracking-[0.14em] uppercase text-[#141413] whitespace-nowrap">
                    Bag
                  </span>
                </Link>
              </div>

              {/* Row 2: Secondary Utility Links in an aligned 3-column grid */}
              <div className="grid grid-cols-3 gap-1 pt-2.5 border-t border-[#E8E5DF]/70 text-[9.5px] sm:text-[10px] text-[#706E6B] tracking-wider uppercase text-center">
                {DRAWER_BOTTOM_LINKS.map((link) => {
                  if (link.href === '#') {
                    return (
                      <span key={link.label} className="py-1 text-[#141413] font-medium whitespace-nowrap">
                        {link.label}
                      </span>
                    );
                  }
                  return (
                    <Link
                      key={link.label}
                      href={link.href}
                      onClick={() => handleSetOpen(false)}
                      className="hover:text-[#141413] transition-colors py-1 whitespace-nowrap"
                    >
                      {link.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
