// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Supabase Error Formatting and Diagnostic Logging Helper
// ==============================================================================

export interface FormattedSupabaseError {
  message: string;
  code?: string;
  details?: string;
  hint?: string;
  formatted: string;
}

/**
 * Extracts and formats diagnostic details from Supabase PostgrestError or standard Error objects.
 * Prevents PostgrestError instances from being logged or rendered as empty `{}`.
 */
export function extractSupabaseError(error: unknown): FormattedSupabaseError {
  if (!error) {
    return { message: 'Unknown error occurred.', formatted: 'Unknown error occurred.' };
  }

  if (typeof error === 'string') {
    return { message: error, formatted: error };
  }

  if (typeof error === 'object' && error !== null) {
    const err = error as Record<string, unknown>;
    const message = typeof err.message === 'string' && err.message.trim() !== ''
      ? err.message
      : typeof err.error_description === 'string'
      ? err.error_description
      : 'Database operation failed.';

    const code = typeof err.code === 'string' && err.code.trim() !== '' ? err.code : undefined;
    const details = typeof err.details === 'string' && err.details.trim() !== '' ? err.details : undefined;
    const hint = typeof err.hint === 'string' && err.hint.trim() !== '' ? err.hint : undefined;

    const parts: string[] = [message];
    if (code) parts.push(`(Code: ${code})`);
    if (details && details !== message) parts.push(`Details: ${details}`);
    if (hint) parts.push(`Hint: ${hint}`);

    return {
      message,
      code,
      details,
      hint,
      formatted: parts.join(' | '),
    };
  }

  if (error instanceof Error) {
    return { message: error.message, formatted: error.message };
  }

  const str = String(error);
  return { message: str, formatted: str };
}

/**
 * Logs structured Supabase errors ensuring all error fields (message, code, details, hint)
 * are visible in terminal and console logs rather than rendering as `{}`.
 */
export function logSupabaseError(context: string, error: unknown, extra?: Record<string, unknown>): void {
  const extracted = extractSupabaseError(error);
  console.error(`[${context}] Error: ${extracted.formatted}`, {
    message: extracted.message,
    code: extracted.code,
    details: extracted.details,
    hint: extracted.hint,
    ...(extra || {}),
  });
}

/**
 * Returns a clean user-facing error message with diagnostic context.
 */
export function getSupabaseErrorMessage(error: unknown, fallback = 'Operation failed.'): string {
  if (!error) return fallback;
  const extracted = extractSupabaseError(error);
  return extracted.formatted || fallback;
}
