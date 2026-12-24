export interface SubCategory {
  readonly title: string;
  readonly href: string;
  readonly featured?: boolean;
}

export interface NavCategory {
  readonly label: string;
  readonly href: string;
  readonly badge?: string;
  readonly subcategories?: readonly SubCategory[];
}

/**
 * Primary Navigation Single Source of Truth
 * Exactly four approved items for Elavin Fashion Hub:
 * 1. New Arrivals
 * 2. Kurtis (with 5 varieties)
 * 3. Kurta Sets (with 5 varieties)
 * 4. Collections
 */
export const PRIMARY_NAVIGATION: readonly NavCategory[] = [
  {
    label: 'New Arrivals',
    href: '/collections/new-arrivals',
    badge: 'New',
  },
  {
    label: 'Kurtis',
    href: '/category/kurtis',
    subcategories: [
      { title: 'View All Kurtis', href: '/category/kurtis', featured: true },
      { title: 'Printed Straight Kurti', href: '/category/kurtis?variety=printed-straight-kurti' },
      { title: 'Chikankari Kurti', href: '/category/kurtis?variety=chikankari-kurti' },
      { title: 'A-Line Kurti', href: '/category/kurtis?variety=a-line-kurti' },
      { title: 'Short Kurti', href: '/category/kurtis?variety=short-kurti' },
      { title: 'Anarkali / Flared Kurti', href: '/category/kurtis?variety=anarkali-flared-kurti' },
    ],
  },
  {
    label: 'Kurta Sets',
    href: '/category/kurta-sets',
    subcategories: [
      { title: 'View All Kurta Sets', href: '/category/kurta-sets', featured: true },
      { title: 'Straight Kurta + Pant Set', href: '/category/kurta-sets?variety=straight-kurta-pant-set' },
      { title: 'Kurta + Palazzo Set', href: '/category/kurta-sets?variety=kurta-palazzo-set' },
      { title: 'Anarkali Kurta Set', href: '/category/kurta-sets?variety=anarkali-kurta-set' },
      { title: 'Embroidered 3-Piece Kurta Set', href: '/category/kurta-sets?variety=embroidered-3-piece-kurta-set' },
      { title: 'Sharara Kurta Set', href: '/category/kurta-sets?variety=sharara-kurta-set' },
    ],
  },
  {
    label: 'Collections',
    href: '/collections',
    subcategories: [
      { title: 'All Collections', href: '/collections', featured: true },
      { title: 'Kurtis', href: '/collections/kurtis' },
      { title: 'Kurta Sets', href: '/collections/kurta-sets' },
    ],
  },
] as const;

/**
 * Secondary bottom utility links for mobile drawer
 */
export const DRAWER_BOTTOM_LINKS = [
  { label: 'Track Order', href: '/orders' },
  { label: 'INR (₹)', href: '#' },
  { label: 'Size Guide', href: '/size-guide' },
] as const;
