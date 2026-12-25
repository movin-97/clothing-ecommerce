'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Administrative Console Root Layout
// Enterprise Staff RBAC Protection (Centralized Route-Aware Guard),
// Responsive Sidebar & Shared Shell
// ==============================================================================

import React, { useState, useEffect } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { AccessDenied, StaffAuthProvider, useStaffAuth } from '@/features/admin';
import { AdminSidebar, AdminTopbar } from '@/components/admin';
import { ADMIN_EXEMPT_PATHS, normalizeAdminPathname } from '@/lib/rbac/admin-permissions';
import { BrandedLoader } from '@/components/shared/feedback/BrandedLoader';

function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { isStaff, isLoading, canAccessRoute } = useStaffAuth();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const normalizedPath = normalizeAdminPathname(pathname);
  const isLoginRoute = normalizedPath === '/admin/login';
  const isExemptRoute = ADMIN_EXEMPT_PATHS.includes(normalizedPath);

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
    if (!isLoading && !isStaff && !isLoginRoute) {
      router.replace('/admin/login');
    }
  }, [isLoading, isStaff, isLoginRoute, router]);

  // If on login route, bypass admin shell
  if (isLoginRoute) {
    return <>{children}</>;
  }

  // Loading state while verifying staff credentials
  if (isLoading) {
    return <BrandedLoader delayMs={150} label="Verifying Staff Credentials" />;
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

  // Centralized Default-Deny Route Guard covering ALL /admin/** pages
  const routeDecision = isExemptRoute ? { allowed: true, requiredPermissions: [], label: '' } : canAccessRoute(normalizedPath);

  return (
    <div className="fixed inset-0 overflow-hidden flex bg-[#FBFBF9] admin-typography text-[#141413] print:static print:inset-auto print:overflow-visible print:block print:h-auto print:bg-white">
      {/* Desktop Persistent Sidebar (Fixed 100%, Independent Scroll) */}
      <div
        data-admin-sidebar
        className="hidden lg:flex shrink-0 h-full print:hidden"
      >
        <AdminSidebar />
      </div>

      {/* Mobile Sidebar Overlay & Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex print:hidden">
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
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden print:block print:h-auto print:overflow-visible">
        <AdminTopbar onToggleMobileSidebar={() => setMobileSidebarOpen(true)} />
        <main className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6 print:p-0 print:m-0 print:max-w-none print:overflow-visible print:space-y-0">
          {routeDecision.allowed ? (
            children
          ) : (
            <AccessDenied
              title="Access Restricted"
              message={
                routeDecision.reason ||
                'Your staff role does not possess the permissions required to access this module.'
              }
              requiredPermission={
                routeDecision.requiredPermissions.length > 0
                  ? routeDecision.requiredPermissions.join(' or ')
                  : undefined
              }
            />
          )}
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
