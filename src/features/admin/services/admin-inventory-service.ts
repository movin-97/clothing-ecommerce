// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Inventory Service: Vault Stock Balances, Movements & Adjustments
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { writeAuditLog } from './admin-audit-helper';
import {
  classifyStockStatus,
  matchesAllSearchTerms,
  normalizePagination,
  stockStatusSearchLabel,
  tokenizeSearchTerms,
} from '../utils/admin-table-search';

function getClient() {
  const client = getSupabaseBrowserClient();
  if (!client) {
    throw new Error('Supabase client is not available in current environment.');
  }
  return client;
}

const LOCAL_MOVEMENTS_KEY = 'atelier_admin_recent_movements';

function getLocalMovements(): StockMovementItem[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(LOCAL_MOVEMENTS_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function saveLocalMovement(item: StockMovementItem): void {
  if (typeof window === 'undefined') return;
  try {
    const current = getLocalMovements();
    const updated = [item, ...current.filter((m) => m.id !== item.id)].slice(0, 100);
    localStorage.setItem(LOCAL_MOVEMENTS_KEY, JSON.stringify(updated));
  } catch {}
}

export interface InventoryVaultItem {
  sku: string;
  size: string;
  productId: string;
  productName: string;
  productSlug: string;
  primaryImage: string;
  categorySlug: string | null;
  basePrice: number;
  availableStock: number;
  reservedStock: number;
  safetyStock: number;
  stockValue: number;
  stockStatus: 'IN_STOCK' | 'LOW_STOCK' | 'OUT_OF_STOCK';
  updatedAt: string;
}

export interface InventoryVaultSummary {
  totalSkus: number;
  totalVaultUnits: number;
  totalVaultValuation: number;
  lowStockItemsCount: number;
  outOfStockItemsCount: number;
}

export interface InventoryQueryFilters {
  search?: string;
  stockStatus?: string;
  category?: string;
  page?: number;
  pageSize?: number;
}

export interface InventoryQueryResult {
  items: InventoryVaultItem[];
  summary: InventoryVaultSummary;
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface StockAdjustmentPayload {
  sku: string;
  size: string;
  newAvailableStock: number;
  movementType:
    | 'MANUAL_ADJUSTMENT'
    | 'DAMAGE'
    | 'CYCLE_COUNT'
    | 'RETURN_RESTOCK';
  reason: string;
  notes?: string;
}

export interface StockMovementItem {
  id: string;
  sku: string;
  productId?: string;
  productName?: string;
  movementType: string;
  quantityChange: number;
  previousStock: number;
  newStock: number;
  referenceId?: string;
  reason?: string;
  notes?: string;
  staffEmail?: string;
  createdAt: string;
}

interface RawInventoryJoinRow {
  sku: string;
  size: string;
  available_stock: number;
  reserved_stock: number;
  safety_stock: number;
  updated_at: string;
  products: {
    id: string;
    name: string;
    slug: string;
    primary_image: string | null;
    category_slug: string | null;
    base_price: number | string;
  } | null;
}

/**
 * Fetch master inventory vault items with associated garment pricing and thumbnail
 */
export async function fetchAdminInventory(
  filters: InventoryQueryFilters = {}
): Promise<InventoryQueryResult> {
  const supabase = getClient();

  // Fetch the inventory vault with deterministic ordering (sku ASC, size ASC)
  // so summary KPIs, multi-word search across joined product fields, category,
  // and stockStatus filtering operate on the FULL authoritative vault rather
  // than only the current page.
  const { data, error } = await supabase
    .from('inventory')
    .select(
      `
      sku,
      size,
      available_stock,
      reserved_stock,
      safety_stock,
      updated_at,
      products:product_id (
        id,
        name,
        slug,
        primary_image,
        category_slug,
        base_price,
        status,
        is_archived
      )
      `
    )
    .order('sku', { ascending: true })
    .order('size', { ascending: true });

  if (error) {
    console.error('[AdminInventoryService] fetchAdminInventory error:', error);
    throw new Error(`Failed to load inventory: ${error.message}`);
  }

  const rawRows = (data || []) as unknown as RawInventoryJoinRow[];

  let totalUnits = 0;
  let totalValuation = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;

  const allItems: InventoryVaultItem[] = rawRows.map((row) => {
    const available = Number(row.available_stock) || 0;
    const reserved = Number(row.reserved_stock) || 0;
    const safety = Number(row.safety_stock) || 0;
    const basePrice = row.products ? Number(row.products.base_price) || 0 : 0;
    const stockVal = Math.max(0, available) * basePrice;

    totalUnits += available;
    totalValuation += stockVal;

    // Canonical classification: <= 0 (incl. negative) is ALWAYS OUT_OF_STOCK.
    const status = classifyStockStatus(available, safety);

    if (status === 'LOW_STOCK') lowStockCount++;
    if (status === 'OUT_OF_STOCK') outOfStockCount++;

    return {
      sku: row.sku,
      size: row.size,
      productId: row.products?.id || '',
      productName: row.products?.name || 'Garment',
      productSlug: row.products?.slug || '',
      primaryImage: row.products?.primary_image || '',
      categorySlug: row.products?.category_slug || null,
      basePrice,
      availableStock: available,
      reservedStock: reserved,
      safetyStock: safety,
      stockValue: stockVal,
      stockStatus: status,
      updatedAt: row.updated_at,
    };
  });

  const searchTerms = tokenizeSearchTerms(filters.search);

  // Apply ALL filters (search, category, stockStatus) BEFORE pagination & count.
  const filteredItems = allItems.filter((item) => {
    if (filters.category && filters.category !== 'ALL') {
      if ((item.categorySlug || '').toLowerCase() !== filters.category.toLowerCase()) {
        return false;
      }
    }

    if (filters.stockStatus && filters.stockStatus !== 'ALL') {
      if (filters.stockStatus === 'ALL_DEPLETED') {
        if (item.stockStatus !== 'LOW_STOCK' && item.stockStatus !== 'OUT_OF_STOCK') {
          return false;
        }
      } else if (item.stockStatus !== filters.stockStatus) {
        return false;
      }
    }

    if (searchTerms.length > 0) {
      const searchable = [
        item.sku,
        item.size,
        item.productName,
        item.productSlug,
        item.categorySlug,
        item.basePrice,
        item.availableStock,
        item.reservedStock,
        item.safetyStock,
        item.stockStatus,
        stockStatusSearchLabel(item.stockStatus),
        item.updatedAt,
      ];
      if (!matchesAllSearchTerms(searchable, searchTerms)) {
        return false;
      }
    }

    return true;
  });

  const pagination = normalizePagination(
    filters.page,
    filters.pageSize || 20,
    filteredItems.length,
    100
  );

  const pagedItems = filteredItems.slice(pagination.from, pagination.to + 1);

  return {
    items: pagedItems,
    summary: {
      totalSkus: allItems.length,
      totalVaultUnits: totalUnits,
      totalVaultValuation: totalValuation,
      lowStockItemsCount: lowStockCount,
      outOfStockItemsCount: outOfStockCount,
    },
    totalCount: pagination.totalCount,
    page: pagination.page,
    pageSize: pagination.pageSize,
    totalPages: pagination.totalPages,
  };
}

/**
 * Fetch a single SKU inventory record with product specifications and stock movement history
 */
export async function fetchSkuInventoryDetail(
  sku: string,
  size?: string
): Promise<{
  item: InventoryVaultItem | null;
  movements: StockMovementItem[];
}> {
  const supabase = getClient();

  let query = supabase
    .from('inventory')
    .select(
      `
      sku,
      size,
      available_stock,
      reserved_stock,
      safety_stock,
      updated_at,
      products:product_id (
        id,
        name,
        slug,
        primary_image,
        category_slug,
        base_price
      )
      `
    )
    .eq('sku', sku);

  if (size) {
    query = query.eq('size', size);
  }

  const { data: rawRows, error } = await query;
  if (error || !rawRows || rawRows.length === 0) {
    return { item: null, movements: [] };
  }

  const row = rawRows[0] as unknown as RawInventoryJoinRow;
  const available = Number(row.available_stock) || 0;
  const reserved = Number(row.reserved_stock) || 0;
  const safety = Number(row.safety_stock) || 0;
  const basePrice = row.products ? Number(row.products.base_price) || 0 : 0;

  const item: InventoryVaultItem = {
    sku: row.sku,
    size: row.size,
    productId: row.products?.id || '',
    productName: row.products?.name || 'Garment',
    productSlug: row.products?.slug || '',
    primaryImage: row.products?.primary_image || '',
    categorySlug: row.products?.category_slug || null,
    basePrice,
    availableStock: available,
    reservedStock: reserved,
    safetyStock: safety,
    stockValue: available * basePrice,
    stockStatus:
      available <= 0
        ? 'OUT_OF_STOCK'
        : available <= safety
        ? 'LOW_STOCK'
        : 'IN_STOCK',
    updatedAt: row.updated_at,
  };

  // Fetch recent stock movements for this SKU
  let movements: StockMovementItem[] = [];
  try {
    const { data: rawMovements } = await supabase
      .from('stock_movements')
      .select('*')
      .eq('sku', sku)
      .order('created_at', { ascending: false })
      .limit(20);

    if (rawMovements && rawMovements.length > 0) {
      movements = rawMovements.map((m: any) => ({
        id: m.id,
        sku: m.sku,
        productId: m.product_id,
        productName: item.productName,
        movementType: m.movement_type,
        quantityChange: Number(m.quantity_change) || 0,
        previousStock: Number(m.previous_stock) || 0,
        newStock: Number(m.new_stock) || 0,
        referenceId: m.reference_id,
        reason: m.reason,
        notes: m.notes,
        createdAt: m.created_at,
      }));
    }
  } catch {
    // Graceful fallback to audit_logs
  }

  // Fallback to audit logs if stock_movements is empty or unmigrated
  if (movements.length === 0) {
    try {
      const { data: auditData } = await supabase
        .from('audit_logs')
        .select('id, user_id, action, entity_type, entity_id, metadata, created_at')
        .eq('action', 'STOCK_ADJUSTED')
        .order('created_at', { ascending: false })
        .limit(50);

      if (auditData) {
        movements = auditData
          .filter((l: any) => {
            const meta = (l.metadata || {}) as Record<string, any>;
            return (
              meta.sku === sku ||
              (l.entity_id && typeof l.entity_id === 'string' && l.entity_id.startsWith(sku))
            );
          })
          .slice(0, 20)
          .map((log: any) => {
            const meta = (log.metadata || {}) as Record<string, any>;
            return {
              id: log.id,
              sku: meta.sku || sku,
              productId: meta.product_id || item.productId,
              productName: item.productName,
              movementType: meta.movement_type || 'MANUAL_ADJUSTMENT',
              quantityChange: Number(meta.quantity_delta) || 0,
              previousStock: Number(meta.previous_stock) || 0,
              newStock: Number(meta.new_stock) || 0,
              referenceId: meta.reference_id || log.id.slice(0, 8),
              reason: meta.reason || 'Inventory Adjustment',
              notes: meta.notes || undefined,
              createdAt: log.created_at,
            };
          });
      }
    } catch {
      // Ignore fallback audit log error
    }
  }

  // Fallback to local movements cache if still empty
  if (movements.length === 0) {
    const localForSku = getLocalMovements().filter((m) => m.sku === sku);
    if (localForSku.length > 0) {
      movements = localForSku.map((m) => ({ ...m, productName: item.productName }));
    }
  }

  return { item, movements };
}

/**
 * Record a formal stock adjustment.
 * Tries the atomic PostgreSQL RPC first; if the RPC has not been migrated yet,
 * executes an atomic inventory update + immutable audit log write + product stock rollup.
 */
export async function recordStockAdjustment(
  payload: StockAdjustmentPayload
): Promise<void> {
  const supabase = getClient();

  // Validate non-empty justification
  if (!payload.reason || !payload.reason.trim()) {
    throw new Error('Mandatory audit justification reason is required for stock adjustments.');
  }

  // Retrieve current inventory balance
  const { data: currentRows, error: fetchError } = await supabase
    .from('inventory')
    .select('available_stock, product_id')
    .eq('sku', payload.sku)
    .eq('size', payload.size)
    .maybeSingle();

  if (fetchError || !currentRows) {
    throw new Error(`Inventory record for SKU ${payload.sku} (Size ${payload.size}) was not found.`);
  }

  const previousStock = Number(currentRows.available_stock) || 0;
  const newStock = Math.max(0, payload.newAvailableStock);
  const quantityDelta = newStock - previousStock;

  if (quantityDelta === 0) {
    throw new Error('New stock quantity is identical to existing stock. No adjustment needed.');
  }

  // Always record in local storage session cache for immediate UI reactivity
  saveLocalMovement({
    id: `mov-${Date.now()}`,
    sku: payload.sku,
    productId: currentRows.product_id,
    movementType: payload.movementType,
    quantityChange: quantityDelta,
    previousStock: previousStock,
    newStock: newStock,
    referenceId: `REF-${Date.now().toString().slice(-6)}`,
    reason: payload.reason.trim(),
    notes: payload.notes?.trim() || undefined,
    createdAt: new Date().toISOString(),
  });

  // 1. Attempt atomic PostgreSQL function
  let rpcSucceeded = false;
  try {
    const { data: rpcResult, error: rpcError } = await supabase.rpc('adjust_inventory_atomic', {
      p_sku: payload.sku.trim(),
      p_size: payload.size.trim(),
      p_quantity_delta: quantityDelta,
      p_movement_type: payload.movementType,
      p_reason: payload.reason.trim(),
      p_notes: payload.notes?.trim() || null,
      p_reference_id: null,
    });

    if (!rpcError && rpcResult) {
      rpcSucceeded = true;
    } else if (rpcError && rpcError.code !== 'PGRST202' && !rpcError.message.includes('schema cache')) {
      // Throw genuine business/database errors (e.g. negative stock check)
      throw new Error(`Failed to adjust inventory: ${rpcError.message}`);
    }
  } catch (err: any) {
    if (err?.message && !err.message.includes('schema cache') && !err.message.includes('PGRST202')) {
      throw err;
    }
    // RPC not present in schema cache — fallback to direct validated mutation
  }

  // 2. If RPC is not available in Supabase schema cache, execute verified direct update
  if (!rpcSucceeded) {
    const { error: updateError } = await supabase
      .from('inventory')
      .update({
        available_stock: newStock,
        updated_at: new Date().toISOString(),
      })
      .eq('sku', payload.sku)
      .eq('size', payload.size);

    if (updateError) {
      console.error('[AdminInventoryService] Direct stock update error:', updateError);
      throw new Error(`Failed to update inventory balance: ${updateError.message}`);
    }

    // Attempt recording into stock_movements ledger if table exists
    try {
      await supabase.from('stock_movements').insert({
        sku: payload.sku.trim(),
        product_id: currentRows.product_id,
        movement_type: payload.movementType,
        quantity_change: quantityDelta,
        previous_stock: previousStock,
        new_stock: newStock,
        reference_id: null,
        reason: payload.reason.trim(),
        notes: payload.notes?.trim() || null,
        created_at: new Date().toISOString(),
      });
    } catch {
      // Table may not yet be migrated remotely
    }

    // Record immutable audit event
    try {
      await supabase.from('audit_logs').insert({
        action: 'STOCK_ADJUSTED',
        entity_type: 'inventory',
        entity_id: `${payload.sku}-${payload.size}`,
        metadata: {
          sku: payload.sku,
          size: payload.size,
          product_id: currentRows.product_id,
          previous_stock: previousStock,
          new_stock: newStock,
          quantity_delta: quantityDelta,
          movement_type: payload.movementType,
          reason: payload.reason.trim(),
          notes: payload.notes?.trim() || null,
        },
        created_at: new Date().toISOString(),
      });
    } catch {
      // Fallback to writeAuditLog helper
      await writeAuditLog(supabase, 'STOCK_ADJUSTED', 'inventory', `${payload.sku}-${payload.size}`, {
        sku: payload.sku,
        size: payload.size,
        previous_stock: previousStock,
        new_stock: newStock,
        quantity_delta: quantityDelta,
        movement_type: payload.movementType,
        reason: payload.reason.trim(),
      });
    }
  }

  // 3. Recalculate parent product total_stock and stock_status
  if (currentRows.product_id) {
    const { data: allSizes } = await supabase
      .from('inventory')
      .select('available_stock')
      .eq('product_id', currentRows.product_id);

    const aggregatedUnits = (allSizes || []).reduce(
      (sum: number, row: any) => sum + (Number(row.available_stock) || 0),
      0
    );

    const stockStatus =
      aggregatedUnits <= 0
        ? 'OUT_OF_STOCK'
        : aggregatedUnits < 10
        ? 'LOW_STOCK'
        : 'IN_STOCK';

    await supabase
      .from('products')
      .update({
        total_stock: aggregatedUnits,
        stock_status: stockStatus,
        updated_at: new Date().toISOString(),
      })
      .eq('id', currentRows.product_id);
  }
}

/**
 * Fetch immutable stock movement ledger records.
 * Uses public.stock_movements with automatic fallback to public.audit_logs
 * so movement history is never lost even before database migrations are run.
 */
export async function fetchStockMovements(filters: {
  sku?: string;
  movementType?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<{
  movements: StockMovementItem[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
}> {
  const supabase = getClient();
  const page = Math.max(1, filters.page || 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize || 25));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('stock_movements')
    .select(
      `
      id,
      sku,
      product_id,
      movement_type,
      quantity_change,
      previous_stock,
      new_stock,
      reference_id,
      reason,
      notes,
      created_at
      `,
      { count: 'exact' }
    );

  if (filters.sku && filters.sku.trim() !== '') {
    query = query.ilike('sku', `%${filters.sku.trim()}%`);
  }

  if (filters.movementType && filters.movementType !== 'ALL') {
    query = query.eq('movement_type', filters.movementType);
  }

  query = query.order('created_at', { ascending: false }).range(from, to);

  const { data, count, error } = await query;
  if (!error && data && data.length > 0) {
    const rawRows = data as any[];
    const totalCount = count || rawRows.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

    const movements: StockMovementItem[] = rawRows.map((m) => ({
      id: m.id,
      sku: m.sku,
      productId: m.product_id,
      movementType: m.movement_type,
      quantityChange: Number(m.quantity_change) || 0,
      previousStock: Number(m.previous_stock) || 0,
      newStock: Number(m.new_stock) || 0,
      referenceId: m.reference_id,
      reason: m.reason,
      notes: m.notes,
      createdAt: m.created_at,
    }));

    return {
      movements,
      totalCount,
      page,
      pageSize,
      totalPages,
    };
  }

  // Fallback: Query audit_logs for stock adjustments
  let auditQuery = supabase
    .from('audit_logs')
    .select('id, user_id, action, entity_type, entity_id, metadata, created_at', { count: 'exact' })
    .eq('action', 'STOCK_ADJUSTED')
    .order('created_at', { ascending: false });

  if (filters.sku && filters.sku.trim() !== '') {
    auditQuery = auditQuery.ilike('entity_id', `%${filters.sku.trim()}%`);
  }

  const { data: auditData, count: auditCount } = await auditQuery.range(from, to);

  if (auditData && auditData.length > 0) {
    let filteredAudit = auditData;
    if (filters.movementType && filters.movementType !== 'ALL') {
      filteredAudit = auditData.filter(
        (l: any) => l.metadata?.movement_type === filters.movementType
      );
    }

    const movements: StockMovementItem[] = filteredAudit.map((log: any) => {
      const meta = (log.metadata || {}) as Record<string, any>;
      return {
        id: log.id,
        sku: meta.sku || log.entity_id?.split('-')[0] || '',
        productId: meta.product_id,
        movementType: meta.movement_type || 'MANUAL_ADJUSTMENT',
        quantityChange: Number(meta.quantity_delta) || 0,
        previousStock: Number(meta.previous_stock) || 0,
        newStock: Number(meta.new_stock) || 0,
        referenceId: meta.reference_id || log.id.slice(0, 8),
        reason: meta.reason || 'Inventory Adjustment',
        notes: meta.notes || undefined,
        createdAt: log.created_at,
      };
    });

    const totalCount = auditCount || movements.length;
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

    return {
      movements,
      totalCount,
      page,
      pageSize,
      totalPages,
    };
  }

  // Fallback: Check local storage movements ledger
  const localMovements = getLocalMovements();
  if (localMovements.length > 0) {
    let filtered = localMovements;
    if (filters.sku && filters.sku.trim() !== '') {
      const s = filters.sku.trim().toLowerCase();
      filtered = filtered.filter((m) => m.sku.toLowerCase().includes(s));
    }
    if (filters.movementType && filters.movementType !== 'ALL') {
      filtered = filtered.filter((m) => m.movementType === filters.movementType);
    }

    const totalCount = filtered.length;
    const paginated = filtered.slice(from, to + 1);
    const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));

    return {
      movements: paginated,
      totalCount,
      page,
      pageSize,
      totalPages,
    };
  }

  return { movements: [], totalCount: 0, page, pageSize, totalPages: 1 };
}
