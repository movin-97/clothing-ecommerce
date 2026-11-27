'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { PRIMARY_NAVIGATION } from '@/config/navigation';

export function Navigation() {
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);

  return (
    <nav
      className="flex items-center gap-7 xl:gap-10 2xl:gap-12 whitespace-nowrap"
      aria-label="Main Women's Navigation"
    >
      {PRIMARY_NAVIGATION.map((item) => {
        const hasSubcategories = Boolean(item.subcategories && item.subcategories.length > 0);
        const isOpen = activeDropdown === item.label;

        return (
          <div
            key={item.label}
            className="relative"
            onMouseEnter={() => hasSubcategories && setActiveDropdown(item.label)}
            onMouseLeave={() => setActiveDropdown(null)}
            onFocus={() => hasSubcategories && setActiveDropdown(item.label)}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setActiveDropdown(null);
              }
            }}
          >
            <Link
              href={item.href}
              aria-expanded={hasSubcategories ? isOpen : undefined}
              aria-haspopup={hasSubcategories ? 'true' : undefined}
              className={`group relative flex items-center gap-1.5 py-2 text-[12px] xl:text-[13px] font-medium tracking-[0.18em] xl:tracking-[0.2em] uppercase transition-colors ${
                isOpen ? 'text-[#9E8975]' : 'text-[#141413] hover:text-[#9E8975]'
              }`}
            >
              <span>{item.label}</span>
              {item.badge && (
                <span className="ml-1 rounded-none bg-[#141413] px-1.5 py-0.5 text-[8.5px] font-medium text-white tracking-widest uppercase">
                  {item.badge}
                </span>
              )}
              {hasSubcategories && (
                <ChevronDown
                  className={`h-3 w-3 stroke-[1.5] transition-transform duration-200 ${
                    isOpen ? 'rotate-180 text-[#9E8975]' : 'text-[#706E6B]'
                  }`}
                />
              )}
              {/* Subtle luxury underline indicator on hover or open */}
              <span
                className={`absolute bottom-0 left-0 h-[1.5px] bg-[#9E8975] transition-all duration-200 ${
                  isOpen ? 'w-full' : 'w-0 group-hover:w-full'
                }`}
              />
            </Link>

            {/* Dropdown Menu */}
            {hasSubcategories && isOpen && (
              <div
                role="menu"
                aria-label={`${item.label} submenu`}
                className="absolute left-1/2 -translate-x-1/2 top-full z-50 pt-2 animate-in fade-in slide-in-from-top-1 duration-150"
              >
                <div className="w-64 border border-[#E8E5DF] bg-[#FBFBF9] p-4 shadow-xl">
                  <div className="space-y-1">
                    {item.subcategories?.map((sub) => (
                      <Link
                        key={sub.title}
                        href={sub.href}
                        role="menuitem"
                        className={`block py-1.5 text-xs transition-colors ${
                          sub.featured
                            ? 'font-medium tracking-wide text-[#141413] border-b border-[#E8E5DF]/60 pb-2 mb-2 hover:text-[#9E8975]'
                            : 'font-light text-[#706E6B] hover:text-[#141413] hover:translate-x-0.5 transition-transform'
                        }`}
                      >
                        {sub.title}
                      </Link>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
