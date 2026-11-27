'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Administrative Console Sidebar Navigation
// Modern Luxury Light Theme with Clear Hierarchy, Expand/Collapse & Strict Active Matching
// ==============================================================================

import React, { useState, useMemo } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChevronDown,
  ChevronRight,
  X,
  ExternalLink,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { ADMIN_NAVIGATION, type AdminNavItem } from '@/config/admin-navigation';
import { useStaffAuth } from '@/features/admin';
import { useBusinessSettings } from '@/features/store-settings';

interface AdminSidebarProps {
  onCloseMobile?: () => void;
  className?: string;
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
}

const SIDEBAR_COLLAPSE_STORAGE_KEY = 'atelier_admin_sidebar_collapsed';
const GROUP_COLLAPSE_STORAGE_KEY = 'atelier_admin_collapsed_groups';

/**
 * Deterministically resolves the single best-matching navigation item for the current URL path.
 * 1. Exact match (pathname === item.href) has highest priority.
 * 2. If no exact match, finds the longest matching prefix (item.href + '/')
 *    so nested detail routes (/admin/inventory/[sku]/adjust) cleanly map to their parent (/admin/inventory)
 *    without falsely activating parent routes on sibling paths (/admin/inventory/movements).
 */
function resolveActiveHref(pathname: string, allItems: AdminNavItem[]): string | null {
  // 1. Exact match check
  const exact = allItems.find((item) => item.href === pathname);
  if (exact) return exact.href;

  // 2. Longest prefix match for nested routes
  let bestMatch: string | null = null;
  let longestPrefixLength = 0;

  for (const item of allItems) {
    // Root '/admin' only matches exactly '/admin'
    if (item.href === '/admin') continue;

    const prefix = item.href + '/';
    if (pathname.startsWith(prefix) && item.href.length > longestPrefixLength) {
      bestMatch = item.href;
      longestPrefixLength = item.href.length;
    }
  }

  return bestMatch;
}

export function AdminSidebar({
  onCloseMobile,
  className = '',
  isCollapsed: controlledCollapsed,
  onToggleCollapse: controlledToggle,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const { storeName } = useBusinessSettings();
  const monogram = (storeName || 'Elavin').trim().charAt(0).toUpperCase() || 'E';

  // Internal collapse state with persistent fallback if not controlled externally (Default: EXPANDED)
  const [internalCollapsed, setInternalCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      const saved = localStorage.getItem(SIDEBAR_COLLAPSE_STORAGE_KEY);
      return saved !== null ? saved === 'true' : false;
    } catch {
      return false;
    }
  });

  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>(() => {
    if (typeof window === 'undefined') return {};
    try {
      const saved = localStorage.getItem(GROUP_COLLAPSE_STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const isCollapsed =
    controlledCollapsed !== undefined ? controlledCollapsed : internalCollapsed;

  const handleToggleSidebar = () => {
    if (controlledToggle) {
      controlledToggle();
    } else {
      setInternalCollapsed((prev) => {
        const next = !prev;
        try {
          localStorage.setItem(SIDEBAR_COLLAPSE_STORAGE_KEY, String(next));
        } catch {}
        return next;
      });
    }
  };

  const toggleGroup = (groupId: string) => {
    setCollapsedGroups((prev) => {
      const next = { ...prev, [groupId]: !prev[groupId] };
      try {
        localStorage.setItem(GROUP_COLLAPSE_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  // Flatten all authorized items to compute the single active route
  const allNavItems = useMemo(() => {
    return ADMIN_NAVIGATION.flatMap((group) => {
      if (group.permission && !hasPermission(group.permission) && !isSuperAdmin) {
        return [];
      }
      return group.items.filter((item) => {
        if (!item.permission) return true;
        return isSuperAdmin || hasPermission(item.permission);
      });
    });
  }, [hasPermission, isSuperAdmin]);

  const activeHref = useMemo(() => {
    return resolveActiveHref(pathname, allNavItems);
  }, [pathname, allNavItems]);

  return (
    <aside
      className={`bg-white text-[#141413] flex flex-col h-full border-r border-[#E8E5DF] select-none transition-all duration-200 ${
        isCollapsed ? 'w-18' : 'w-64'
      } ${className}`}
      aria-label="Admin Navigation Sidebar"
    >
      {/* Brand Header */}
      <div
        className={`h-16 flex items-center border-b border-[#E8E5DF] shrink-0 bg-white ${
          isCollapsed ? 'justify-center px-2' : 'justify-between px-4'
        }`}
      >
        <Link
          href="/admin"
          className="flex items-center gap-2.5 overflow-hidden group"
          title={`${storeName} Admin Overview`}
        >
          <div className="h-8 w-8 bg-[#141413] text-white flex items-center justify-center rounded-xs font-serif font-bold text-sm shrink-0 shadow-xs group-hover:bg-[#2E2C29] transition-colors">
            {monogram}
          </div>
          {!isCollapsed && (
            <div className="min-w-0">
              <span className="font-serif text-sm font-semibold tracking-wide text-[#141413] block leading-tight truncate">
                {storeName}
              </span>
              <span className="text-[9px] uppercase tracking-[0.2em] text-[#9E8975] font-semibold block truncate">
                Admin Console
              </span>
            </div>
          )}
        </Link>

        {/* Desktop Collapse / Expand Toggle Button */}
        {!onCloseMobile && (
          <button
            type="button"
            onClick={handleToggleSidebar}
            className={`hidden lg:flex items-center justify-center p-1.5 text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] rounded-xs transition-colors ${
              isCollapsed ? 'mt-2' : ''
            }`}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="h-4 w-4 stroke-[1.75]" />
            ) : (
              <PanelLeftClose className="h-4 w-4 stroke-[1.75]" />
            )}
          </button>
        )}

        {/* Mobile Drawer Close Button */}
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden text-[#706E6B] hover:text-[#141413] p-1.5 rounded-xs hover:bg-[#F4F1EA] transition-colors"
            aria-label="Close navigation sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Navigation Group Items (Independent Scroll Region) */}
      <div className="flex-1 min-h-0 overflow-y-auto p-3 space-y-4 scrollbar-thin scrollbar-thumb-[#E8E5DF]">
        {ADMIN_NAVIGATION.map((group) => {
          // If group requires a permission and user doesn't have it (and not SuperAdmin), skip
          if (group.permission && !hasPermission(group.permission) && !isSuperAdmin) {
            return null;
          }

          // Filter authorized items inside group
          const visibleItems = group.items.filter((item) => {
            if (!item.permission) return true;
            return isSuperAdmin || hasPermission(item.permission);
          });

          if (visibleItems.length === 0) return null;

          const isGroupCollapsed = Boolean(collapsedGroups[group.id]);
          const GroupIcon = group.icon;
          const containsActiveItem = visibleItems.some((item) => item.href === activeHref);

          // Collapsed Icon Rail View
          if (isCollapsed) {
            return (
              <div
                key={group.id}
                className={`space-y-1.5 py-1.5 border-b border-[#E8E5DF]/60 last:border-b-0 ${
                  containsActiveItem ? 'bg-[#FAF8F5]/60 rounded-xs' : ''
                }`}
              >
                <div
                  className={`flex justify-center py-1 ${
                    containsActiveItem ? 'text-[#141413]' : 'text-[#8C8881]'
                  }`}
                  title={group.title}
                >
                  <GroupIcon className="h-4 w-4 stroke-[1.75]" />
                </div>
                <div className="space-y-1">
                  {visibleItems.map((item) => {
                    const isActive = item.href === activeHref;
                    const ItemIcon = item.icon || GroupIcon;

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={onCloseMobile}
                        title={`${group.title}: ${item.title}`}
                        className={`flex items-center justify-center h-9 w-9 mx-auto rounded-xs transition-colors relative ${
                          isActive
                            ? 'bg-[#141413] text-white shadow-xs font-medium'
                            : 'text-[#55534E] hover:bg-[#F4F1EA] hover:text-[#141413]'
                        }`}
                      >
                        <ItemIcon
                          className={`h-4 w-4 shrink-0 ${
                            isActive ? 'text-white' : 'text-[#706E6B]'
                          }`}
                        />
                        {item.badge && (
                          <span
                            className={`absolute top-1 right-1 h-2 w-2 rounded-full ${
                              isActive ? 'bg-white' : 'bg-[#141413]'
                            }`}
                          />
                        )}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          }

          // Full Expanded View
          return (
            <div key={group.id} className="space-y-1">
              {/* Group Header / Expand-Collapse Trigger */}
              <button
                type="button"
                onClick={() => toggleGroup(group.id)}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 text-[10.5px] font-bold uppercase tracking-[0.16em] transition-colors rounded-xs group ${
                  containsActiveItem
                    ? 'text-[#141413] bg-[#F4F1EA]/50'
                    : 'text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA]/60'
                }`}
                aria-expanded={!isGroupCollapsed}
                title={`${isGroupCollapsed ? 'Expand' : 'Collapse'} ${group.title}`}
              >
                <span className="flex items-center gap-2 truncate">
                  <GroupIcon
                    className={`h-3.5 w-3.5 stroke-[1.75] shrink-0 ${
                      containsActiveItem ? 'text-[#141413]' : 'text-[#9E8975]'
                    }`}
                  />
                  <span className="truncate">{group.title}</span>
                </span>
                <span className="p-0.5 rounded-xs group-hover:bg-[#E8E5DF]/50 transition-colors shrink-0">
                  {isGroupCollapsed ? (
                    <ChevronRight className="h-3.5 w-3.5 text-[#8C8881]" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 text-[#8C8881]" />
                  )}
                </span>
              </button>

              {/* Submenu Children with Clear Left Guide Rail Indentation */}
              {!isGroupCollapsed && (
                <div className="ml-3 pl-2.5 border-l border-[#E8E5DF] space-y-0.5 mt-0.5">
                  {visibleItems.map((item) => {
                    const isActive = item.href === activeHref;
                    const ItemIcon = item.icon;

                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={onCloseMobile}
                        title={item.title}
                        className={`flex items-center justify-between px-2.5 py-1.5 text-xs rounded-xs transition-colors min-h-[34px] group ${
                          isActive
                            ? 'bg-[#141413] text-white font-medium shadow-xs'
                            : 'text-[#55534E] hover:bg-[#F4F1EA] hover:text-[#141413] font-normal'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0 truncate">
                          {ItemIcon && (
                            <ItemIcon
                              className={`h-3.5 w-3.5 shrink-0 ${
                                isActive
                                  ? 'text-white'
                                  : 'text-[#8C8881] group-hover:text-[#141413]'
                              }`}
                            />
                          )}
                          <span className="truncate">{item.title}</span>
                        </span>
                        {item.badge && (
                          <span
                            className={`shrink-0 px-1.5 py-0.5 text-[9px] font-bold rounded-xs tabular-nums ${
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-[#E8E5DF] text-[#141413]'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer / Storefront Portal Link */}
      <div className="p-3 border-t border-[#E8E5DF] shrink-0 bg-[#FAF9F6]">
        <Link
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          title="Visit Live Storefront Portal"
          className={`flex items-center text-xs text-[#55534E] hover:text-[#141413] transition-colors rounded-xs hover:bg-[#F4F1EA] ${
            isCollapsed ? 'justify-center p-2' : 'justify-between px-3 py-2'
          }`}
        >
          <span className="flex items-center gap-2 truncate font-medium">
            <Sparkles className="h-4 w-4 text-[#9E8975] shrink-0" />
            {!isCollapsed && <span className="truncate">View Storefront</span>}
          </span>
          {!isCollapsed && <ExternalLink className="h-3.5 w-3.5 text-[#8C8881] shrink-0" />}
        </Link>
      </div>
    </aside>
  );
}
