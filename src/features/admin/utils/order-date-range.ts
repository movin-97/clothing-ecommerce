// ==============================================================================
// ELAVIN FASHION HUB — Shared Admin Date-Range Boundary Utilities
// Authoritative business timezone: Asia/Kolkata (IST, UTC+05:30, no DST).
// Always produces half-open UTC intervals: [startUtc, endUtc)
// suitable for querying `timestamp_col >= startUtc AND timestamp_col < endUtc`.
// ==============================================================================

export const ORDER_BUSINESS_TIMEZONE = 'Asia/Kolkata';

const IST_OFFSET_MS = 330 * 60 * 1000; // +05:30
const DAY_MS = 24 * 60 * 60 * 1000;

export type OrderDatePreset =
  | 'ALL'
  | 'TODAY'
  | 'YESTERDAY'
  | 'THIS_WEEK'
  | 'THIS_MONTH'
  | 'THIS_YEAR'
  | 'CUSTOM';

export type AdminDatePreset = OrderDatePreset;

export type OrderDateSummaryKey = 'TODAY' | 'YESTERDAY' | 'THIS_WEEK' | 'THIS_MONTH';

export const ADMIN_DATE_PRESET_OPTIONS: ReadonlyArray<{
  value: AdminDatePreset;
  label: string;
}> = [
  { value: 'ALL', label: 'All Dates' },
  { value: 'TODAY', label: 'Today' },
  { value: 'YESTERDAY', label: 'Yesterday' },
  { value: 'THIS_WEEK', label: 'This Week' },
  { value: 'THIS_MONTH', label: 'This Month' },
  { value: 'THIS_YEAR', label: 'This Year' },
  { value: 'CUSTOM', label: 'Custom Date Range' },
];

export interface OrderDateRangeBounds {
  startUtc: string;
  endUtc: string;
  startDateIst: string; // YYYY-MM-DD
  endDateIst: string;   // YYYY-MM-DD (inclusive calendar date)
  label: string;
}

export interface CustomDateValidationResult {
  valid: boolean;
  error?: string;
}

const DATE_INPUT_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function toIsoDateString(year: number, month: number, day: number): string {
  return `${year}-${pad2(month)}-${pad2(day)}`;
}

function utcMsToIstIsoDate(utcMs: number): string {
  const shifted = new Date(utcMs + IST_OFFSET_MS);
  return toIsoDateString(
    shifted.getUTCFullYear(),
    shifted.getUTCMonth() + 1,
    shifted.getUTCDate()
  );
}

function parseDateInputParts(value: string): { year: number; month: number; day: number } | null {
  const match = DATE_INPUT_RE.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month - 1, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function istMidnightToUtcMs(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day) - IST_OFFSET_MS;
}

export function getIstDateParts(now: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  dayOfWeek: number;
} {
  const shifted = new Date(now.getTime() + IST_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    dayOfWeek: shifted.getUTCDay(),
  };
}

function formatShortIstDate(utcMs: number): string {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: ORDER_BUSINESS_TIMEZONE,
    day: '2-digit',
    month: 'short',
  }).format(new Date(utcMs));
}

export function formatIstTimestamp(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: ORDER_BUSINESS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(d);
}

export function validateCustomDateRange(
  startDate?: string,
  endDate?: string
): CustomDateValidationResult {
  const start = (startDate || '').trim();
  const end = (endDate || '').trim();

  if (!start || !end) {
    return { valid: false, error: 'Please select both a start date and an end date.' };
  }
  if (!parseDateInputParts(start) || !parseDateInputParts(end)) {
    return { valid: false, error: 'Please enter valid calendar dates (YYYY-MM-DD).' };
  }
  if (start > end) {
    return { valid: false, error: 'Start date cannot be later than end date.' };
  }
  return { valid: true };
}

/**
 * Compute half-open UTC interval [startUtc, endUtc) for the requested date preset
 * in Asia/Kolkata business time. Returns null when preset is 'ALL' or invalid CUSTOM.
 */
export function computeOrderDateBounds(
  preset: OrderDatePreset,
  options: { startDate?: string; endDate?: string; now?: Date } = {}
): OrderDateRangeBounds | null {
  if (preset === 'ALL') return null;

  const now = options.now ?? new Date();
  const { year, month, day, dayOfWeek } = getIstDateParts(now);

  if (preset === 'TODAY') {
    const startMs = istMidnightToUtcMs(year, month, day);
    const endMs = startMs + DAY_MS;
    const dateStr = toIsoDateString(year, month, day);
    return {
      startUtc: new Date(startMs).toISOString(),
      endUtc: new Date(endMs).toISOString(),
      startDateIst: dateStr,
      endDateIst: dateStr,
      label: formatShortIstDate(startMs),
    };
  }

  if (preset === 'YESTERDAY') {
    const todayStartMs = istMidnightToUtcMs(year, month, day);
    const startMs = todayStartMs - DAY_MS;
    const dateStr = utcMsToIstIsoDate(startMs);
    return {
      startUtc: new Date(startMs).toISOString(),
      endUtc: new Date(todayStartMs).toISOString(),
      startDateIst: dateStr,
      endDateIst: dateStr,
      label: formatShortIstDate(startMs),
    };
  }

  if (preset === 'THIS_WEEK') {
    // Monday-start week: Sunday (0) -> offset 6, Monday (1) -> 0, ..., Saturday (6) -> 5
    const daysSinceMonday = (dayOfWeek + 6) % 7;
    const todayStartMs = istMidnightToUtcMs(year, month, day);
    const startMs = todayStartMs - daysSinceMonday * DAY_MS;
    const endMs = startMs + 7 * DAY_MS;
    return {
      startUtc: new Date(startMs).toISOString(),
      endUtc: new Date(endMs).toISOString(),
      startDateIst: utcMsToIstIsoDate(startMs),
      endDateIst: utcMsToIstIsoDate(endMs - DAY_MS),
      label: `${formatShortIstDate(startMs)} – ${formatShortIstDate(endMs - DAY_MS)}`,
    };
  }

  if (preset === 'THIS_MONTH') {
    const startMs = istMidnightToUtcMs(year, month, 1);
    const nextMonthYear = month === 12 ? year + 1 : year;
    const nextMonth = month === 12 ? 1 : month + 1;
    const endMs = istMidnightToUtcMs(nextMonthYear, nextMonth, 1);
    const monthLabel = new Intl.DateTimeFormat('en-IN', {
      timeZone: ORDER_BUSINESS_TIMEZONE,
      month: 'short',
      year: 'numeric',
    }).format(new Date(startMs));
    return {
      startUtc: new Date(startMs).toISOString(),
      endUtc: new Date(endMs).toISOString(),
      startDateIst: utcMsToIstIsoDate(startMs),
      endDateIst: utcMsToIstIsoDate(endMs - DAY_MS),
      label: monthLabel,
    };
  }

  if (preset === 'THIS_YEAR') {
    const startMs = istMidnightToUtcMs(year, 1, 1);
    const endMs = istMidnightToUtcMs(year + 1, 1, 1);
    return {
      startUtc: new Date(startMs).toISOString(),
      endUtc: new Date(endMs).toISOString(),
      startDateIst: `${year}-01-01`,
      endDateIst: `${year}-12-31`,
      label: `FY/CY ${year}`,
    };
  }

  // CUSTOM
  const validation = validateCustomDateRange(options.startDate, options.endDate);
  if (!validation.valid) return null;

  const startParts = parseDateInputParts(options.startDate!);
  const endParts = parseDateInputParts(options.endDate!);
  if (!startParts || !endParts) return null;

  const startMs = istMidnightToUtcMs(startParts.year, startParts.month, startParts.day);
  const endMs = istMidnightToUtcMs(endParts.year, endParts.month, endParts.day) + DAY_MS;
  return {
    startUtc: new Date(startMs).toISOString(),
    endUtc: new Date(endMs).toISOString(),
    startDateIst: toIsoDateString(startParts.year, startParts.month, startParts.day),
    endDateIst: toIsoDateString(endParts.year, endParts.month, endParts.day),
    label: `${formatShortIstDate(startMs)} – ${formatShortIstDate(endMs - DAY_MS)}`,
  };
}

/**
 * Generates a safe, deterministic filename such as:
 *   Elavin-Orders-2026-12-01-to-2026-12-24.xlsx
 *   Elavin-Payments-All-Dates-2026-12-24.csv
 */
export function buildSafeExportFilename(
  dataset: 'Orders' | 'Payments',
  bounds: OrderDateRangeBounds | null,
  extension: 'csv' | 'xlsx' | 'pdf',
  now: Date = new Date()
): string {
  const today = utcMsToIstIsoDate(now.getTime());
  const rangePart = bounds
    ? `${bounds.startDateIst}-to-${bounds.endDateIst}`
    : `All-Dates-${today}`;
  return `Elavin-${dataset}-${rangePart}.${extension}`;
}
