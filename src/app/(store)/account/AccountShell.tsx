'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  User as UserIcon,
  MapPin,
  KeyRound,
  Settings,
  LogOut,
  LayoutDashboard,
  Heart,
  AlertCircle,
  CheckCircle2,
  Package,
} from 'lucide-react';
import { useAuth, ProtectedRoute } from '@/features/authentication';
import {
  Breadcrumb,
  Badge,
  ConfirmationDialog,
  toast,
} from '@/components/shared';

const navigationLinks = [
  { label: 'Overview', href: '/account', icon: LayoutDashboard },
  { label: 'Orders & Dispatches', href: '/account/orders', icon: Package },
  { label: 'My Profile', href: '/account/profile', icon: UserIcon },
  { label: 'Saved Wishlist', href: '/account/wishlist', icon: Heart },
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
  const router = useRouter();
  const { user, customerProfile, isEmailVerified, logout, isLoading: isAuthLoading } = useAuth();
  const [isLogoutDialogOpen, setIsLogoutDialogOpen] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logout();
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
      setIsLogoutDialogOpen(false);
    }
  };

  const isWishlistRoute = pathname === '/account/wishlist';
  const displayName = customerProfile?.displayName || user?.displayName || (isWishlistRoute ? 'Client Guest' : 'Valued Client');
  const email = customerProfile?.email || user?.email || (isWishlistRoute ? 'Sign in to sync your wishlist' : '');

  const shellContent = (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 space-y-8">
      {/* Breadcrumb Header */}
      <div className="border-b border-[#E8E5DF] pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Client Salon', href: '/account' },
            { label: pathname === '/account' ? 'Overview' : pathname.replace('/account/', '').replace('-', ' ') },
          ]}
        />

        <div className="flex items-center gap-2">
          {user ? (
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
          ) : (
            <Link
              href="/login?returnUrl=/account/wishlist"
              className="text-xs text-[#9E8975] hover:text-[#141413] underline transition-colors"
            >
              Sign in to sync wishlist
            </Link>
          )}
        </div>
      </div>

      {/* Unverified Email Alert Banner */}
      {user && !isEmailVerified && (
        <div className="flex items-center justify-between gap-3 p-3.5 bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs font-light">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 stroke-[1.75]" />
            <span>Your email address has not been verified yet. Verify now to secure order notifications.</span>
          </div>
          <Link
            href="/verify-email"
            className="font-medium underline shrink-0 hover:text-[#78350F] transition-colors"
          >
            Verify Email
          </Link>
        </div>
      )}

        {/* Dashboard Layout: Sidebar + Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
          {/* Navigation Sidebar */}
          <aside className="lg:col-span-1 space-y-6">
            {/* User Mini Card */}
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

            {/* Navigation Links */}
            <nav className="flex flex-col space-y-1 bg-[#FFFFFF] border border-[#E8E5DF] p-2 shadow-2xs">
              {navigationLinks.map((item) => {
                const isActive = pathname === item.href;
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

              {/* Authentication Action: Sign Out for authenticated clients, Sign In for unauthenticated guests */}
              {!isAuthLoading && (
                user ? (
                  <button
                    type="button"
                    onClick={() => setIsLogoutDialogOpen(true)}
                    className="flex items-center gap-3 px-3 py-2.5 text-xs font-medium uppercase tracking-[0.12em] text-[#991B1B] hover:bg-[#FEF2F2] transition-colors mt-2 border-t border-[#E8E5DF]/60 text-left cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <Link
                    href={`/login?returnUrl=${encodeURIComponent(pathname)}`}
                    className="flex items-center gap-3 px-3 py-2.5 text-xs font-medium uppercase tracking-[0.12em] text-[#141413] hover:bg-[#F4F1EA] transition-colors mt-2 border-t border-[#E8E5DF]/60 text-left cursor-pointer"
                  >
                    <UserIcon className="h-3.5 w-3.5 shrink-0 stroke-[1.5]" />
                    <span>Sign In</span>
                  </Link>
                )
              )}
            </nav>
          </aside>

          {/* Main Content Area */}
          <main className="lg:col-span-3">
            {children}
          </main>
        </div>

        {/* Logout Confirmation Dialog */}
        <ConfirmationDialog
          isOpen={isLogoutDialogOpen}
          onClose={() => setIsLogoutDialogOpen(false)}
          onConfirm={handleLogout}
          title="Sign Out"
          description="Are you sure you wish to conclude your client session? Any pending items in your shopping bag will be preserved."
          confirmText="Yes, Sign Out"
          cancelText="Stay Signed In"
          variant="destructive"
          isLoading={isLoggingOut}
        />
      </div>
  );

  if (isWishlistRoute) {
    return shellContent;
  }

  return <ProtectedRoute>{shellContent}</ProtectedRoute>;
}
