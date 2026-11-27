// ==============================================================================
// ELAVIN FASHION HUB — Admin Dashboard Operational Analytics Service
// Authoritative Supabase Database Queries & Aggregations
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export interface DashboardMetrics {
  totalOrders: number;
  ordersPendingPayment: number;
  ordersConfirmed: number;
  ordersDispatched: number;
  ordersDelivered: number;
  ordersCancelled: number;
  grossSales: number;
  netSales: number;
  taxCollected: number;
  totalCustomers: number;
  totalProducts: number;
  publishedProducts: number;
  lowStockCount: number;
  outOfStockCount: number;
  pendingReturnsCount: number;
}

export interface RecentOrderSummary {
  id: string;
  orderNumber: string;
  customerName: string;
  totalAmount: number;
  paymentStatus: string;
  orderStatus: string;
  createdAt: string;
  itemsCount: number;
}

export interface LowStockAlertItem {
  sku: string;
  productName: string;
  size: string;
  availableStock: number;
  safetyStock: number;
  status: string;
}

export async function fetchDashboardOverviewData(dateRangeDays = 30): Promise<{
  metrics: DashboardMetrics;
  recentOrders: RecentOrderSummary[];
  lowStockItems: LowStockAlertItem[];
}> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    throw new Error('Supabase client unavailable');
  }

  const startDate = dateRangeDays > 0
    ? new Date(Date.now() - dateRangeDays * 24 * 60 * 60 * 1000).toISOString()
    : null;

  // 1. Fetch Orders within date range
  let ordersQuery = supabase
    .from('orders')
    .select('id, estimated_total, subtotal, tax_amount, payment_status, order_status, created_at, items, delivery_address');

  if (startDate) {
    ordersQuery = ordersQuery.gte('created_at', startDate);
  }

  const { data: ordersData, error: ordersError } = await ordersQuery.order('created_at', { ascending: false });
  if (ordersError) {
    console.warn('[AdminDashboard] Error fetching orders:', ordersError);
  }

  const orders = ordersData || [];

  // Compute Metrics
  let totalOrders = orders.length;
  let ordersPendingPayment = 0;
  let ordersConfirmed = 0;
  let ordersDispatched = 0;
  let ordersDelivered = 0;
  let ordersCancelled = 0;
  let grossSales = 0;
  let taxCollected = 0;
  let netSales = 0;

  for (const o of orders) {
    const total = Number(o.estimated_total || 0);
    const tax = Number(o.tax_amount || 0);
    const sub = Number(o.subtotal || 0);

    if (o.payment_status === 'PAID') {
      grossSales += total;
      taxCollected += tax;
      netSales += sub;
    }

    if (o.order_status === 'PENDING_PAYMENT') ordersPendingPayment++;
    else if (o.order_status === 'CONFIRMED' || o.order_status === 'ALLOCATED' || o.order_status === 'PACKED') ordersConfirmed++;
    else if (o.order_status === 'SHIPPED' || o.order_status === 'OUT_FOR_DELIVERY') ordersDispatched++;
    else if (o.order_status === 'DELIVERED') ordersDelivered++;
    else if (o.order_status === 'CANCELLED') ordersCancelled++;
  }

  // 2. Fetch Customers Count
  const { count: customersCount } = await supabase
    .from('profiles')
    .select('*', { count: 'exact', head: true });

  // 3. Fetch Products & Inventory Metrics via parallel HEAD counts (zero-row memory overhead)
  const [totRes, pubRes, lowRes, outRes] = await Promise.all([
    supabase.from('products').select('*', { count: 'exact', head: true }),
    supabase.from('products').select('*', { count: 'exact', head: true }).eq('status', 'PUBLISHED').eq('is_archived', false),
    supabase.from('products').select('*', { count: 'exact', head: true }).eq('stock_status', 'LOW_STOCK').eq('is_archived', false),
    supabase.from('products').select('*', { count: 'exact', head: true }).eq('stock_status', 'OUT_OF_STOCK').eq('is_archived', false),
  ]);

  const totalProducts = totRes.count || 0;
  const publishedProducts = pubRes.count || 0;
  let lowStockCount = lowRes.count || 0;
  let outOfStockCount = outRes.count || 0;

  // 4. Fetch Low Stock Alert Items for Vault Display (up to 20 actionable rows)
  const { data: inventoryData } = await supabase
    .from('inventory')
    .select('sku, size, available_stock, reserved_stock, safety_stock, product_id, products(name)')
    .order('available_stock', { ascending: true })
    .limit(20);

  const lowStockItems: LowStockAlertItem[] = [];

  if (inventoryData) {
    for (const inv of inventoryData) {
      const avail = Number(inv.available_stock || 0);
      const safety = Number(inv.safety_stock || 3);
      const rawProd = inv.products as unknown as { name?: string } | { name?: string }[] | null;
      const productName = (Array.isArray(rawProd) ? rawProd[0]?.name : rawProd?.name) || 'Garment';

      if (avail === 0) {
        if (!outOfStockCount) outOfStockCount++;
        lowStockItems.push({
          sku: inv.sku,
          productName,
          size: inv.size,
          availableStock: avail,
          safetyStock: safety,
          status: 'OUT_OF_STOCK',
        });
      } else if (avail <= safety) {
        if (!lowStockCount) lowStockCount++;
        lowStockItems.push({
          sku: inv.sku,
          productName,
          size: inv.size,
          availableStock: avail,
          safetyStock: safety,
          status: 'LOW_STOCK',
        });
      }
    }
  }

  // 5. Fetch Pending Returns Count
  let pendingReturnsCount = 0;
  try {
    const { count: retCount } = await supabase
      .from('order_requests')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'PENDING');
    pendingReturnsCount = retCount || 0;
  } catch {
    // Non-fatal if table not yet populated
  }

  // 6. Map Recent Orders (up to 8)
  const recentOrders: RecentOrderSummary[] = orders.slice(0, 8).map((o) => {
    const addr = (o.delivery_address || {}) as Record<string, unknown>;
    const customerName = String(addr.name || addr.recipient_name || 'Valued Client');
    const items = Array.isArray(o.items) ? o.items : [];

    return {
      id: o.id,
      orderNumber: `#${String(o.id).slice(0, 8).toUpperCase()}`,
      customerName,
      totalAmount: Number(o.estimated_total || 0),
      paymentStatus: o.payment_status,
      orderStatus: o.order_status,
      createdAt: o.created_at,
      itemsCount: items.length,
    };
  });

  return {
    metrics: {
      totalOrders,
      ordersPendingPayment,
      ordersConfirmed,
      ordersDispatched,
      ordersDelivered,
      ordersCancelled,
      grossSales,
      netSales,
      taxCollected,
      totalCustomers: customersCount || 0,
      totalProducts,
      publishedProducts,
      lowStockCount,
      outOfStockCount,
      pendingReturnsCount,
    },
    recentOrders,
    lowStockItems: lowStockItems.slice(0, 6),
  };
}
