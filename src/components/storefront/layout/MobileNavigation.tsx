'use client';

import { useState, useEffect, useRef, useCallback, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Menu, X, ChevronRight, Search, LogOut } from 'lucide-react';
import { PRIMARY_NAVIGATION } from '@/config/navigation';
import { useAuth } from '@/features/authentication';
import { useBusinessSettings } from '@/features/store-settings';
import { toast } from '@/components/shared';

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
  const { user, logout } = useAuth();
  const { storeName } = useBusinessSettings();
  const [isLoggingOut, setIsLoggingOut] = useState(false);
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

            {/* 4. Drawer Utility Footer: Customer Sign Out only (no duplicated header shortcuts) */}
            {user && (
              <div className="border-t border-[#E8E5DF] bg-[#F4F1EA] p-4 shrink-0">
                <button
                  type="button"
                  disabled={isLoggingOut}
                  onClick={async () => {
                    setIsLoggingOut(true);
                    try {
                      await logout();
                      handleSetOpen(false);
                      toast.info('Signed Out', {
                        description: 'You have safely ended your client session.',
                      });
                      router.push('/login');
                    } catch {
                      toast.error('Sign Out Failed', {
                        description: 'Unable to complete sign out. Please try again.',
                      });
                    } finally {
                      setIsLoggingOut(false);
                    }
                  }}
                  className="w-full flex items-center justify-center gap-2 min-h-[42px] px-3 py-2 border border-[#E8E5DF] bg-white text-xs font-medium uppercase tracking-[0.14em] text-[#991B1B] hover:bg-[#FEF2F2] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5 stroke-[1.5]" />
                  <span>{isLoggingOut ? 'Signing Out...' : 'Sign Out'}</span>
                </button>
              </div>
            )}
          </div>
        </div>,
        document.body
      )}
    </div>
  );
}
