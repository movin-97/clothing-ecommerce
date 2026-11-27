'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Administrative Console Root Layout
// Enterprise Staff RBAC Protection, Responsive Sidebar & Shared Shell
// ==============================================================================

import React, { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { StaffAuthProvider, useStaffAuth } from '@/features/admin';
import { AdminSidebar, AdminTopbar } from '@/components/admin';
import { Spinner } from '@/components/shared';

function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isStaff, isLoading } = useStaffAuth();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Lock body scroll and listen for Escape key when mobile drawer is open
  useEffect(() => {
    if (mobileSidebarOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileSidebarOpen) {
        setMobileSidebarOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileSidebarOpen]);

  // Lock root document scroll to prevent viewport scroll leakage in admin console
  useEffect(() => {
    const originalHtmlOverflow = document.documentElement.style.overflow;
    const originalBodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';

    return () => {
      document.documentElement.style.overflow = originalHtmlOverflow;
      document.body.style.overflow = originalBodyOverflow;
    };
  }, []);

  // Declarative redirect on unauthorized / customer session (avoids setState during render)
  useEffect(() => {
    if (!isLoading && !isStaff && pathname !== '/admin/login') {
      router.replace('/admin/login');
    }
  }, [isLoading, isStaff, pathname, router]);

  // If on login route, bypass admin shell
  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  // Loading state while verifying staff credentials
  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FBFBF9] flex flex-col items-center justify-center space-y-4">
        <div className="h-10 w-10 bg-[#141413] text-white flex items-center justify-center font-serif text-lg font-bold">
          E
        </div>
        <div className="flex items-center gap-2 text-xs text-[#706E6B]">
          <Spinner size="sm" />
          <span>Verifying Staff Credentials...</span>
        </div>
      </div>
    );
  }

  // Unauthorized / Customer session -> Show splash while redirecting
  if (!isStaff) {
    return (
      <div className="min-h-screen bg-[#FBFBF9] flex flex-col items-center justify-center space-y-3 p-6 text-center">
        <h2 className="font-serif text-xl text-[#141413]">Staff Sign In Required</h2>
        <p className="text-xs text-[#706E6B]">Redirecting to administrative sign in portal...</p>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 overflow-hidden flex bg-[#FBFBF9] admin-typography text-[#141413]">
      {/* Desktop Persistent Sidebar (Fixed 100%, Independent Scroll) */}
      <div className="hidden lg:flex shrink-0 h-full">
        <AdminSidebar />
      </div>

      {/* Mobile Sidebar Overlay & Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-[#141413]/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileSidebarOpen(false)}
            aria-hidden="true"
          />

          {/* Drawer */}
          <div className="relative z-50 flex-1 flex max-w-xs w-full animate-in slide-in-from-left duration-200 h-full">
            <AdminSidebar onCloseMobile={() => setMobileSidebarOpen(false)} className="w-full h-full" />
          </div>
        </div>
      )}

      {/* Main Administrative Surface (Independent Scroll Region) */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        <AdminTopbar onToggleMobileSidebar={() => setMobileSidebarOpen(true)} />
        <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <StaffAuthProvider>
      <AdminShell>{children}</AdminShell>
    </StaffAuthProvider>
  );
}
