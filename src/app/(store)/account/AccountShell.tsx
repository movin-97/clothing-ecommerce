'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  User as UserIcon,
  MapPin,
  KeyRound,
  Settings,
  LayoutDashboard,
  Heart,
  AlertCircle,
  CheckCircle2,
  Package,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useAuth, ProtectedRoute } from '@/features/authentication';
import { Breadcrumb, Badge } from '@/components/shared';

const navigationLinks = [
  { label: 'Overview', href: '/account', icon: LayoutDashboard },
  { label: 'Orders & Dispatches', href: '/account/orders', icon: Package },
  { label: 'My Profile', href: '/account/profile', icon: UserIcon },
  { label: 'Saved Wishlist', href: '/wishlist', icon: Heart },
  { label: 'Address Book', href: '/account/addresses', icon: MapPin },
  { label: 'Security & Password', href: '/account/change-password', icon: KeyRound },
  { label: 'Account Settings', href: '/account/settings', icon: Settings },
];

export function AccountShell({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const pathname = usePathname();
  const tabStripRef = useRef<HTMLDivElement>(null);
  const { user, customerProfile, isEmailVerified } = useAuth();

  const displayName = customerProfile?.displayName || user?.displayName || 'Valued Client';
  const email = customerProfile?.email || user?.email || '';

  const scrollTabs = (direction: 'left' | 'right') => {
    const el = tabStripRef.current;
    if (!el) return;
    el.scrollBy({ left: direction === 'left' ? -180 : 180, behavior: 'smooth' });
  };

  const isRouteActive = (href: string) => {
    if (href === '/account') return pathname === '/account';
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const shellContent = (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8 sm:px-6 lg:px-8 space-y-6 sm:space-y-8">
      {/* Breadcrumb Header */}
      <div className="border-b border-[#E8E5DF] pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'My Account', href: '/account' },
            {
              label:
                pathname === '/account'
                  ? 'Overview'
                  : pathname.replace('/account/', '').split('/')[0].replace(/-/g, ' '),
            },
          ]}
        />

        <div className="flex items-center gap-2 flex-wrap">
          {user && (
            <>
              <Badge variant="accent">Private Client</Badge>
              {isEmailVerified ? (
                <Badge variant="success" className="gap-1">
                  <CheckCircle2 className="h-2.5 w-2.5" /> Verified
                </Badge>
              ) : (
                <Link href="/verify-email">
                  <Badge variant="warning" className="gap-1 hover:opacity-80 transition-opacity">
                    <AlertCircle className="h-2.5 w-2.5" /> Verification Pending
                  </Badge>
                </Link>
              )}
            </>
          )}
        </div>
      </div>

      {/* Unverified Email Alert Banner */}
      {user && !isEmailVerified && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3 p-3.5 bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs font-light">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 stroke-[1.75]" />
            <span>Your email address has not been verified yet. Verify now to secure order notifications.</span>
          </div>
          <Link
            href="/verify-email"
            className="font-medium underline shrink-0 hover:text-[#78350F] transition-colors self-start sm:self-auto"
          >
            Verify Email
          </Link>
        </div>
      )}

      {/* Mobile & Tablet (< lg): Compact Profile Summary + Scrollable Tab Strip with Arrows */}
      <div className="lg:hidden space-y-4">
        <div className="p-4 bg-white border border-[#E8E5DF] shadow-2xs flex items-center justify-between gap-3">
          <div className="min-w-0">
            <span className="text-[9px] uppercase tracking-widest text-[#706E6B] font-medium block">
              Client Profile
            </span>
            <h2 className="font-serif text-lg font-normal text-[#141413] truncate">
              {displayName}
            </h2>
            {email && (
              <p className="text-[11px] font-light text-[#706E6B] truncate">{email}</p>
            )}
          </div>
        </div>

        {/* Horizontal Scrollable Account Tab Strip with Arrow Controls */}
        <div className="relative flex items-center bg-white border border-[#E8E5DF]">
          <button
            type="button"
            onClick={() => scrollTabs('left')}
            aria-label="Scroll account tabs left"
            className="flex h-11 w-9 shrink-0 items-center justify-center border-r border-[#E8E5DF] bg-[#FBFBF9] text-[#141413] hover:bg-[#F4F1EA] transition-colors cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>

          <nav
            ref={tabStripRef}
            aria-label="Account sections"
            className="flex-1 flex items-center overflow-x-auto no-scrollbar scroll-smooth"
          >
            {navigationLinks.map((item) => {
              const isActive = isRouteActive(item.href);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 px-3.5 h-11 text-[11px] font-medium uppercase tracking-[0.1em] whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                    isActive
                      ? 'border-[#141413] bg-[#F4F1EA]/70 text-[#141413]'
                      : 'border-transparent text-[#706E6B] hover:text-[#141413]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => scrollTabs('right')}
            aria-label="Scroll account tabs right"
            className="flex h-11 w-9 shrink-0 items-center justify-center border-l border-[#E8E5DF] bg-[#FBFBF9] text-[#141413] hover:bg-[#F4F1EA] transition-colors cursor-pointer"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Desktop Dashboard Layout: Sidebar + Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        {/* Desktop Navigation Sidebar (No Logout inside Account Navigation) */}
        <aside className="hidden lg:block lg:col-span-1 space-y-6">
          <div className="p-4 bg-[#FFFFFF] border border-[#E8E5DF] shadow-2xs space-y-1">
            <span className="text-[9px] uppercase tracking-widest text-[#706E6B] font-medium">
              Client Profile
            </span>
            <h2 className="font-serif text-lg font-normal text-[#141413] truncate">
              {displayName}
            </h2>
            <p className="text-[11px] font-light text-[#706E6B] truncate">
              {email}
            </p>
          </div>

          <nav className="flex flex-col space-y-1 bg-[#FFFFFF] border border-[#E8E5DF] p-2 shadow-2xs">
            {navigationLinks.map((item) => {
              const isActive = isRouteActive(item.href);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-3 py-2.5 text-xs font-medium uppercase tracking-[0.12em] transition-all duration-150 ${
                    isActive
                      ? 'bg-[#141413] text-[#FBFBF9]'
                      : 'text-[#706E6B] hover:bg-[#F4F1EA] hover:text-[#141413]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Main Content Area */}
        <main className="lg:col-span-3 min-w-0">
          {children}
        </main>
      </div>
    </div>
  );

  return <ProtectedRoute>{shellContent}</ProtectedRoute>;
}
