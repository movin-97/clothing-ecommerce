'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Supabase Realtime Synchronization Hook
// Subscribes to PostgreSQL database changes (INSERT, UPDATE, DELETE)
// Guarantees zero dangling channels with automatic unmount teardown
// ==============================================================================

import { useEffect, useRef } from 'react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import type { RealtimeChannel } from '@supabase/supabase-js';

export type RealtimeEventType = 'INSERT' | 'UPDATE' | 'DELETE' | '*';

export interface UseRealtimeSyncOptions<T = Record<string, unknown>> {
  /** Target PostgreSQL table name (e.g., 'orders', 'products', 'inventory_items', 'banners', 'coupons') */
  table: string;
  /** Schema name, defaults to 'public' */
  schema?: string;
  /** Event to listen for, defaults to '*' */
  event?: RealtimeEventType;
  /** Optional filter string (e.g., 'id=eq.123') */
  filter?: string;
  /** Unique channel name suffix to allow multiple subscriptions to the same table */
  channelSuffix?: string;
  /** Callback fired when an INSERT event occurs */
  onInsert?: (newRecord: T) => void;
  /** Callback fired when an UPDATE event occurs */
  onUpdate?: (newRecord: T, oldRecord: Partial<T>) => void;
  /** Callback fired when a DELETE event occurs */
  onDelete?: (oldRecord: Partial<T>) => void;
  /** Callback fired on any matched change event (ideal for refetch triggers) */
  onChange?: () => void;
  /** Enable/disable subscription conditionally */
  enabled?: boolean;
}

export function useRealtimeSync<T = Record<string, unknown>>({
  table,
  schema = 'public',
  event = '*',
  filter,
  channelSuffix,
  onInsert,
  onUpdate,
  onDelete,
  onChange,
  enabled = true,
}: UseRealtimeSyncOptions<T>) {
  const onInsertRef = useRef(onInsert);
  const onUpdateRef = useRef(onUpdate);
  const onDeleteRef = useRef(onDelete);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onInsertRef.current = onInsert;
    onUpdateRef.current = onUpdate;
    onDeleteRef.current = onDelete;
    onChangeRef.current = onChange;
  });

  useEffect(() => {
    if (!enabled) return;

    const supabase = getSupabaseBrowserClient();
    if (!supabase) return;

    const uniqueId = channelSuffix || Math.random().toString(36).substring(2, 7);
    const channelName = `realtime:${table}:${uniqueId}`;

    let channel: RealtimeChannel | null = null;

    try {
      const channelConfig: any = {
        event,
        schema,
        table,
      };

      if (filter) {
        channelConfig.filter = filter;
      }

      channel = supabase
        .channel(channelName)
        .on(
          'postgres_changes',
          channelConfig,
          (payload: any) => {
            if (payload.eventType === 'INSERT') {
              onInsertRef.current?.(payload.new);
            } else if (payload.eventType === 'UPDATE') {
              onUpdateRef.current?.(payload.new, payload.old);
            } else if (payload.eventType === 'DELETE') {
              onDeleteRef.current?.(payload.old);
            }
            onChangeRef.current?.();
          }
        )
        .subscribe();
    } catch {
      // Non-fatal if WebSockets are disabled in environment
    }

    return () => {
      if (channel && supabase) {
        supabase.removeChannel(channel).catch(() => {
          // Silent cleanup tolerance
        });
      }
    };
  }, [table, schema, event, filter, channelSuffix, enabled]);
}
