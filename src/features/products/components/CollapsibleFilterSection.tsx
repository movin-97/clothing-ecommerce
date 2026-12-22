'use client';

import React, { useId, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';

export interface CollapsibleFilterSectionProps {
  /** Accessible section heading label */
  title: string;
  /** Number of currently active selections inside this filter section */
  selectedCount?: number;
  /** Whether the section starts expanded. Defaults to false (collapsed). */
  defaultOpen?: boolean;
  /** Optional stable suffix for DOM id association */
  id?: string;
  /** Filter control content */
  children: React.ReactNode;
}

/**
 * Reusable accessible accordion section for storefront filter groups.
 * Keeps visibility state isolated from filter selection state so collapsing
 * a section never clears selected checkboxes, buttons, radios, or search text.
 */
export function CollapsibleFilterSection({
  title,
  selectedCount = 0,
  defaultOpen = false,
  id,
  children,
}: CollapsibleFilterSectionProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const generatedId = useId();
  const baseId = id ? `${id}-${generatedId}` : generatedId;
  const headerId = `filter-heading-${baseId}`;
  const panelId = `filter-panel-${baseId}`;

  return (
    <div className="border-b border-[#E8E5DF]">
      <button
        id={headerId}
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls={panelId}
        className="flex w-full items-center justify-between gap-2 py-3.5 text-left transition-colors hover:text-[#9E8975] focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-[#141413] focus-visible:ring-offset-1 cursor-pointer"
      >
        <span className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-semibold tracking-[0.14em] uppercase text-[#55534E] truncate">
            {title}
          </span>
          {selectedCount > 0 && (
            <span
              aria-label={`${selectedCount} selected`}
              className="flex h-4 min-w-[16px] px-1 items-center justify-center rounded-full bg-[#141413] text-[9px] font-semibold text-white shrink-0"
            >
              {selectedCount}
            </span>
          )}
        </span>
        {isOpen ? (
          <ChevronUp className="h-3.5 w-3.5 shrink-0 text-[#55534E] stroke-[1.75]" aria-hidden="true" />
        ) : (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#55534E] stroke-[1.75]" aria-hidden="true" />
        )}
      </button>

      <div
        id={panelId}
        role="region"
        aria-labelledby={headerId}
        aria-hidden={!isOpen}
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${
          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className={`overflow-hidden ${isOpen ? 'visible' : 'invisible'}`}>
          <div className="pb-4 pt-1">{children}</div>
        </div>
      </div>
    </div>
  );
}
