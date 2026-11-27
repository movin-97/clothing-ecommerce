// ==============================================================================
// ELAVIN FASHION HUB — Admin Audit Log Helper
// Secure audit log writer via SECURITY DEFINER PostgreSQL RPC.
// Resolves SEC-01: audit_logs INSERT policy was missing; direct .insert()
// calls failed silently. All writes now route through log_admin_audit_event()
// which derives actor identity from auth.uid() server-side.
// ==============================================================================

import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Write a secure audit log entry via the log_admin_audit_event() SECURITY DEFINER
 * PostgreSQL function. The function derives actor identity from auth.uid() so
 * the client cannot spoof the actor or forge audit records.
 *
 * Errors are suppressed (audit failures must not break business operations),
 * but are logged to the console for observability.
 */
export async function writeAuditLog(
  supabase: SupabaseClient,
  action: string,
  entityType: string,
  entityId?: string | null,
  metadata?: Record<string, unknown>
): Promise<void> {
  try {
    const { error } = await supabase.rpc('log_admin_audit_event', {
      p_action: action,
      p_entity_type: entityType,
      p_entity_id: entityId ?? null,
      p_metadata: metadata ?? {},
    });

    if (error) {
      // Log but don't throw — audit failures must not break business operations
      console.warn(`[AuditLog] Failed to write audit event (${action}/${entityType}):`, error.message);
    }
  } catch (err) {
    console.warn(`[AuditLog] Unexpected error writing audit event (${action}/${entityType}):`, err);
  }
}
