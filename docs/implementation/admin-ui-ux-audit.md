# ATELIER WOMEN — Admin UI/UX Comprehensive Audit & Defect Catalog

**Audit Date**: November 23, 2026  
**Auditor**: Principal Software Architect & QA Lead  
**Scope**: ATELIER Women Admin Dashboard (ATELIER Cockpit) Navigation, Typography, Layout Alignment, Component Standardization, and Accessibility

---

## 1. Executive Summary

This comprehensive UI/UX audit investigates the operational ergonomics, visual consistency, and responsive behavior of the ATELIER Women administrative console across all 80+ App Router routes.

While the backend architecture, Row-Level Security, and Supabase integration are functionally sound, several concrete UI/UX deficiencies were identified that impair usability:
1. **Sidebar Initial State & Group Persistence**: Desktop initial load lacked explicit user-controlled toggle persistence (`localStorage`); navigation groups did not store expanded/collapsed preferences across refreshes.
2. **Search Input & Toolbar Clipping**: `DataTableToolbar` enforced a restrictive `max-w-2xl` container, and `SearchInput` used a fixed `sm:w-64` width (256px), causing longer placeholder strings like `"Search by garment title, SKU, or slug..."` to truncate.
3. **Hardcoded Editorial Typography Leaks**: Several administrative primitives (`AdminPageHeader`, `EmptyState`, `ErrorState`, `ConfirmationDialog`) inadvertently hardcoded `font-serif` (`Cormorant Garamond`), conflicting with enterprise readability standards.
4. **Generic vs Context-Aware Empty States**: The product catalog and table primitives previously used static empty state messages, failing to distinguish between an unpopulated catalog, zero search query matches, active filter exclusions, or database fetch errors.
5. **Action Button & Touch Target Alignment**: Secondary action icons in table rows lacked consistent touch bounding boxes (`min-h-[32px] min-w-[32px]`) and alignment across varying viewport sizes.

---

## 2. Detailed Defect Inventory

| Defect ID | Component / Route | Severity | Issue Description | Root Cause | Remediation Target |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **UI-SB-01** | `AdminSidebar.tsx` | High | Navigation groups and sidebar lack explicit preference persistence; group expansion resets on page navigation | Local state initialized without `localStorage` read/write | Add `localStorage` persistence for `atelier_admin_sidebar_collapsed` and `atelier_admin_collapsed_groups`; default to EXPANDED |
| **UI-SB-02** | `AdminSidebar.tsx` | Medium | No explicit desktop collapse toggle to compact icon rail mode | Desktop sidebar fixed at `w-64` without collapse control | Add collapse toggle button (`PanelLeftClose` / `PanelLeftOpen`) allowing user-controlled collapse to icon rail |
| **UI-TB-01** | `DataTableToolbar.tsx` | High | Filter dropdowns wrap abruptly; search placeholder clipped | `max-w-2xl` container and `w-64` search width constraint | Remove `max-w-2xl`; expand search input to `sm:w-72 lg:w-84`; wrap filters with `gap-2.5 flex-wrap` |
| **UI-TY-01** | `AdminPageHeader.tsx` | Medium | Heading hardcodes `font-serif` luxury font | Line 32 uses `className="font-serif text-2xl..."` | Replace with `font-sans font-semibold text-xl sm:text-2xl text-[#141413] tracking-tight` |
| **UI-TY-02** | `EmptyState.tsx`, `ErrorState.tsx`, `ConfirmationDialog.tsx` | Medium | Modal & state headings use `font-serif` | Hardcoded `font-serif` classes | Standardize to enterprise sans (`font-sans font-semibold`) |
| **UI-PR-01** | `src/app/admin/products/page.tsx` | High | Empty state does not distinguish search vs filter vs empty catalog vs query error | Static props passed to `DataTable` | Implement dynamic empty state logic tailored to active search, active filters, empty catalog, or database failure |
| **UI-PR-02** | `src/app/admin/products/page.tsx` | Medium | Refresh button and "Create New Garment" button wrap inconsistently on mobile | Header actions lacked responsive flex wrapping | Wrap actions in `flex items-center gap-2 flex-wrap` with proper button heights |

---

## 3. Sidebar Alignment & Responsive Specification

### 3.1 Alignment Hierarchy
- **Header (`h-16`)**: Brand mark `[A]` (28x28px), Brand Name ("ATELIER"), Subtitle ("Cockpit · Ops" `text-[9px] uppercase tracking-[0.25em] text-[#9E8975]`), and Toggle Collapse Button (`h-8 w-8`).
- **Group Section Headers**: Uppercase tracking `[0.16em] text-[11px] font-semibold text-[#9E8975]`, chevron indicator right-aligned.
- **Navigation Row Items**:
  - Height: `36px` (`py-2 px-3`).
  - Leading Icon: Fixed `16x16px` (`h-4 w-4 shrink-0`).
  - Label: `text-xs font-normal truncate` with `title={item.title}` for accessibility.
  - Trailing Badge: `shrink-0 px-1.5 py-0.5 text-[9px] font-bold rounded-xs tabular-nums`.
- **Footer**: Storefront portal link pinned to bottom with external link icon.

### 3.2 Viewport Adaptation
- **Desktop (≥ 1024px)**: Expanded by default (`w-64`), user can collapse to compact icon rail (`w-18`).
- **Mobile (< 1024px)**: Hidden by default, opens as slide-in drawer with backdrop, locked background scrolling, and `Escape` key listener.

---

## 4. Product Catalog Specific UI/UX Plan (`/admin/products`)

### 4.1 Empty State Taxonomy
1. **Catalog Empty (`totalCount === 0 && !hasActiveFilters`)**:
   - Icon: `PackageOpen`
   - Title: "Your product vault is empty"
   - Description: "No luxury garments have been added yet. Create your first piece to begin populating the catalog."
   - Action: "Create First Garment" (routes to `/admin/products/new`).
2. **Search Excluded (`search.trim() !== ''`)**:
   - Icon: `Search`
   - Title: `No products matching "${search}"`
   - Description: "We could not find any garments matching your query. Check spelling or try searching by SKU or category."
   - Action: "Clear Search" (resets `search` state).
3. **Filter Excluded (`hasActiveFilters && !search`)**:
   - Icon: `Filter`
   - Title: "No garments match the selected filters"
   - Description: "Try adjusting your category, publishing status, or stock level filters to display more pieces."
   - Action: "Reset Filters" (clears all filters).
4. **Database Query Failed (`error !== null`)**:
   - Icon: `AlertTriangle`
   - Title: "Catalog Synchronization Failed"
   - Description: Displays actual error message.
   - Action: "Retry Query" (calls `loadProducts`).
5. **Loading State (`isLoading === true`)**:
   - Skeleton grid matching table columns.
