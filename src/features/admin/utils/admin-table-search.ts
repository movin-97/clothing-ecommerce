// ==============================================================================
// ELAVIN FASHION HUB — Centralized Admin Table Search, Pagination & Stock Utils
// Single source of truth for:
//   - PostgREST-safe `.or()` escaping & multi-word tokenization
//   - Case-insensitive multi-term object matching (strings, numbers, dates, nested)
//   - Accurate pagination clamping (no empty pages, deterministic ranges)
//   - Canonical inventory stock status classification
// ==============================================================================

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export type CanonicalStockStatus = 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';

export const DEFAULT_LOW_STOCK_THRESHOLD = 5;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value.trim());
}

/**
 * Strips PostgREST filter grammar delimiters so user search input can never
 * break `.or()` syntax or inject extra filter predicates.
 */
export function sanitizePostgrestTerm(raw: string): string {
  return raw
    .trim()
    .replace(/[(),'"`\\*]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Splits a search query into deduplicated, sanitized lowercase tokens (max 6).
 */
export function tokenizeSearchTerms(raw: string | undefined): string[] {
  if (!raw) return [];
  const cleaned = sanitizePostgrestTerm(raw).toLowerCase();
  if (!cleaned) return [];
  const parts = cleaned.split(/\s+/).filter((p) => p.length > 0);
  return Array.from(new Set(parts)).slice(0, 6);
}

/**
 * Builds a PostgREST `.or()` clause matching `token` across `fields` via ILIKE.
 */
export function buildPostgrestOrClause(fields: readonly string[], token: string): string {
  const safe = sanitizePostgrestTerm(token);
  if (!safe || fields.length === 0) return '';
  return fields.map((field) => `${field}.ilike.%${safe}%`).join(',');
}

/**
 * Recursively collects searchable scalar string representations from a business object.
 * Excludes any caller-supplied sensitive keys (never pass passwords/secrets/tokens).
 */
function collectSearchableStrings(
  value: unknown,
  out: string[],
  depth = 0
): void {
  if (value === null || value === undefined || depth > 4) return;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed) out.push(trimmed.toLowerCase());
    return;
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    out.push(String(value).toLowerCase());
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      collectSearchableStrings(item, out, depth + 1);
    }
    return;
  }
  if (typeof value === 'object') {
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (/password|secret|token|hash|signature|key/i.test(k)) continue;
      collectSearchableStrings(v, out, depth + 1);
    }
  }
}

/**
 * Returns true if the combined searchable text of `values` contains every
 * search term in `terms` (order-independent multi-word AND matching).
 */
export function matchesAllSearchTerms(values: readonly unknown[], terms: readonly string[]): boolean {
  if (terms.length === 0) return true;
  const parts: string[] = [];
  for (const val of values) {
    collectSearchableStrings(val, parts);
  }
  const haystack = parts.join(' ');
  return terms.every((term) => haystack.includes(term));
}

/**
 * Canonical inventory stock classification for any SKU / variant balance row.
 * Zero or negative available stock is always OUT_OF_STOCK.
 */
export function classifyStockStatus(
  availableStock: number,
  safetyStock?: number | null
): CanonicalStockStatus {
  const avail = Number.isFinite(availableStock) ? availableStock : 0;
  if (avail <= 0) return 'OUT_OF_STOCK';
  const threshold =
    safetyStock !== null && safetyStock !== undefined && Number.isFinite(safetyStock) && safetyStock > 0
      ? safetyStock
      : DEFAULT_LOW_STOCK_THRESHOLD;
  return avail <= threshold ? 'LOW_STOCK' : 'IN_STOCK';
}

export interface NormalizedPagination {
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  from: number;
  to: number;
}

/**
 * Computes safe, clamped pagination metadata so out-of-range pages never render
 * empty results when valid matching records exist.
 */
export function normalizePagination(
  requestedPage: number | undefined,
  requestedPageSize: number | undefined,
  totalCount: number,
  maxPageSize = 100
): NormalizedPagination {
  const safeTotal = Number.isFinite(totalCount) ? Math.max(0, Math.floor(totalCount)) : 0;
  const pageSize = Math.min(maxPageSize, Math.max(1, Math.floor(requestedPageSize || 20)));
  const totalPages = Math.max(1, Math.ceil(safeTotal / pageSize));
  const rawPage = Math.max(1, Math.floor(requestedPage || 1));
  const page = Math.min(rawPage, totalPages);
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  return { page, pageSize, totalCount: safeTotal, totalPages, from, to };
}

/**
 * Human-readable stock status tokens for search matching (e.g. "out of stock", "low stock").
 */
export function stockStatusSearchLabel(status: CanonicalStockStatus): string {
  switch (status) {
    case 'OUT_OF_STOCK':
      return 'OUT_OF_STOCK out of stock sold out unavailable 0';
    case 'LOW_STOCK':
      return 'LOW_STOCK low stock limited running low';
    case 'IN_STOCK':
      return 'IN_STOCK in stock available';
  }
}
