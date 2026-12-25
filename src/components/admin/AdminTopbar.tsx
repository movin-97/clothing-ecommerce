'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Administrative Top Navigation Bar
// ==============================================================================

import React from 'react';
import { Menu, LogOut } from 'lucide-react';
import { useStaffAuth } from '@/features/admin';
import { useBusinessSettings } from '@/features/store-settings';

interface AdminTopbarProps {
  onToggleMobileSidebar: () => void;
}

export function AdminTopbar({ onToggleMobileSidebar }: AdminTopbarProps) {
  const { staffUser, logout } = useStaffAuth();
  const { storeName } = useBusinessSettings();

  return (
    <header
      data-admin-header
      className="print:hidden h-16 bg-white border-b border-[#E8E5DF] px-4 sm:px-6 lg:px-8 flex items-center justify-between shrink-0 sticky top-0 z-30"
    >
      {/* Left: Mobile Menu Trigger & System Tag */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onToggleMobileSidebar}
          className="lg:hidden p-2 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] rounded-xs transition-colors"
          aria-label="Toggle navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="hidden sm:flex items-center gap-2 text-xs">
          <span className="h-2 w-2 rounded-full bg-[#059669] animate-pulse" />
          <span className="text-[11px] font-medium text-[#706E6B] uppercase tracking-wider">
            {storeName.trim() ? `${storeName.trim()} Operations` : 'Operations'}
          </span>
        </div>
      </div>

      {/* Right: Staff Identity & Actions */}
      <div className="flex items-center gap-3 sm:gap-4">
        {staffUser && (
          <div className="flex items-center gap-3 pr-2 sm:pr-4 border-r border-[#E8E5DF]">
            <div className="h-8 w-8 rounded-full bg-[#141413] text-white flex items-center justify-center font-sans text-xs font-semibold shrink-0">
              {staffUser.displayName.charAt(0).toUpperCase() || 'S'}
            </div>
            <div className="hidden sm:block text-left space-y-0.5">
              <p className="text-xs font-medium text-[#141413] leading-none truncate max-w-[140px]">
                {staffUser.displayName}
              </p>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] font-mono text-[#9E8975] uppercase">
                  {staffUser.role}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Sign Out Button */}
        <button
          type="button"
          onClick={() => logout()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs text-[#706E6B] hover:text-[#B91C1C] hover:bg-[#FEF2F2] border border-transparent hover:border-[#FECACA] rounded-xs transition-colors"
          title="Sign out of Admin Console"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Sign Out</span>
        </button>
      </div>
    </header>
  );
}
