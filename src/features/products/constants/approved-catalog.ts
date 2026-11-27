// ==============================================================================
// ELAVIN FASHION HUB — Approved Catalog Categories, Varieties & Fabrics
// Single Source of Truth (Phase 6 Product Research Data)
// ==============================================================================

export interface ApprovedVarietySpec {
  slug: string;
  name: string;
  categorySlug: 'kurtis' | 'kurti-sets';
  categoryName: 'Kurtis' | 'Kurta Sets';
  approvedFabric: string;
}

export const APPROVED_CATEGORIES = [
  { slug: 'kurtis' as const, name: 'Kurtis' as const },
  { slug: 'kurti-sets' as const, name: 'Kurta Sets' as const },
] as const;

export const APPROVED_VARIETIES: ApprovedVarietySpec[] = [
  // Kurtis
  {
    slug: 'printed-straight-kurti',
    name: 'Printed Straight Kurti',
    categorySlug: 'kurtis',
    categoryName: 'Kurtis',
    approvedFabric: 'Pure Cotton',
  },
  {
    slug: 'chikankari-kurti',
    name: 'Chikankari Kurti',
    categorySlug: 'kurtis',
    categoryName: 'Kurtis',
    approvedFabric: 'Cotton / Modal',
  },
  {
    slug: 'a-line-kurti',
    name: 'A-Line Kurti',
    categorySlug: 'kurtis',
    categoryName: 'Kurtis',
    approvedFabric: 'Cotton Cambric',
  },
  {
    slug: 'short-kurti',
    name: 'Short Kurti',
    categorySlug: 'kurtis',
    categoryName: 'Kurtis',
    approvedFabric: 'Cotton',
  },
  {
    slug: 'anarkali-flared-kurti',
    name: 'Anarkali / Flared Kurti',
    categorySlug: 'kurtis',
    categoryName: 'Kurtis',
    approvedFabric: 'Cotton / Modal',
  },
  // Kurti Sets
  {
    slug: 'straight-kurta-pant-set',
    name: 'Straight Kurta + Pant Set',
    categorySlug: 'kurti-sets',
    categoryName: 'Kurta Sets',
    approvedFabric: 'Combed Cotton',
  },
  {
    slug: 'kurta-palazzo-set',
    name: 'Kurta + Palazzo Set',
    categorySlug: 'kurti-sets',
    categoryName: 'Kurta Sets',
    approvedFabric: 'Cotton Viscose',
  },
  {
    slug: 'anarkali-kurta-set',
    name: 'Anarkali Kurta Set',
    categorySlug: 'kurti-sets',
    categoryName: 'Kurta Sets',
    approvedFabric: 'Cotton / Modal',
  },
  {
    slug: 'embroidered-3-piece-kurta-set',
    name: 'Embroidered 3-Piece Kurta Set',
    categorySlug: 'kurti-sets',
    categoryName: 'Kurta Sets',
    approvedFabric: 'Cotton Blend',
  },
  {
    slug: 'sharara-kurta-set',
    name: 'Sharara Kurta Set',
    categorySlug: 'kurti-sets',
    categoryName: 'Kurta Sets',
    approvedFabric: 'Georgette',
  },
];

export const APPROVED_FABRICS = [
  'Pure Cotton',
  'Cotton / Modal',
  'Cotton Cambric',
  'Cotton',
  'Combed Cotton',
  'Cotton Viscose',
  'Cotton Blend',
  'Georgette',
] as const;

export type ApprovedFabric = (typeof APPROVED_FABRICS)[number];

const NORMALIZED_APPROVED_FABRIC_MAP = new Map<string, ApprovedFabric>(
  APPROVED_FABRICS.map((f) => [f.toLowerCase().replace(/\s+/g, ' ').trim(), f])
);

/**
 * Checks whether a fabric label matches one of the 8 approved primary fabrics.
 * Also recognizes "Cotton Modal" as equivalent to "Cotton / Modal".
 */
export function normalizeApprovedFabric(fabric?: string | null): ApprovedFabric | null {
  if (!fabric) return null;
  const cleaned = fabric.toLowerCase().replace(/\s+/g, ' ').trim();
  if (cleaned === 'cotton modal') return 'Cotton / Modal';
  return NORMALIZED_APPROVED_FABRIC_MAP.get(cleaned) ?? null;
}

export function isApprovedFabric(fabric?: string | null): boolean {
  return normalizeApprovedFabric(fabric) !== null;
}

export function getApprovedFabricForVariety(varietySlug?: string | null): ApprovedFabric | undefined {
  if (!varietySlug) return undefined;
  const match = APPROVED_VARIETIES.find((v) => v.slug === varietySlug);
  return match ? (match.approvedFabric as ApprovedFabric) : undefined;
}
