// ==============================================================================
// ELAVIN FASHION HUB — Admin Order Date-Range Boundary Utilities
// Authoritative business timezone: Asia/Kolkata (IST, UTC+05:30, no DST).
// Always produces half-open UTC intervals: [startUtc, endUtc)
// suitable for querying `created_at >= startUtc AND created_at < endUtc`.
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
  | 'CUSTOM';

export type OrderDateSummaryKey = 'TODAY' | 'YESTERDAY' | 'THIS_WEEK' | 'THIS_MONTH';

export interface OrderDateRangeBounds {
  startUtc: string;
  endUtc: string;
  label: string;
}

export interface CustomDateValidationResult {
  valid: boolean;
  error?: string;
}

const DATE_INPUT_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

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

/**
 * Convert a calendar date at 00:00:00 in Asia/Kolkata to its UTC epoch ms.
 */
function istMidnightToUtcMs(year: number, month: number, day: number): number {
  return Date.UTC(year, month - 1, day) - IST_OFFSET_MS;
}

/**
 * Extract the calendar date (year, month 1-12, day 1-31, weekday 0=Sun..6=Sat)
 * of a given instant in Asia/Kolkata.
 */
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
    return {
      startUtc: new Date(startMs).toISOString(),
      endUtc: new Date(endMs).toISOString(),
      label: formatShortIstDate(startMs),
    };
  }

  if (preset === 'YESTERDAY') {
    const todayStartMs = istMidnightToUtcMs(year, month, day);
    const startMs = todayStartMs - DAY_MS;
    return {
      startUtc: new Date(startMs).toISOString(),
      endUtc: new Date(todayStartMs).toISOString(),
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
      label: monthLabel,
    };
  }

  // CUSTOM
  const validation = validateCustomDateRange(options.startDate, options.endDate);
  if (!validation.valid) return null;

  const startParts = parseDateInputParts(options.startDate!);
  const endParts = parseDateInputParts(options.endDate!);
  if (!startParts || !endParts) return null;

  const startMs = istMidnightToUtcMs(startParts.year, startParts.month, startParts.day);
  // Half-open end: midnight of the day AFTER endDate in IST
  const endMs = istMidnightToUtcMs(endParts.year, endParts.month, endParts.day) + DAY_MS;
  return {
    startUtc: new Date(startMs).toISOString(),
    endUtc: new Date(endMs).toISOString(),
    label: `${formatShortIstDate(startMs)} – ${formatShortIstDate(endMs - DAY_MS)}`,
  };
}
