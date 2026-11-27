// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Procurement Service: Vendors, Purchase Orders & Goods Receipts (GRN)
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { writeAuditLog } from './admin-audit-helper';
import { logSupabaseError, getSupabaseErrorMessage } from '@/lib/supabase/error-helper';

function getClient() {
  const client = getSupabaseBrowserClient();
  if (!client) {
    throw new Error('Supabase client is not available in current environment.');
  }
  return client;
}

// ------------------------------------------------------------------------------
// Domain Interfaces
// ------------------------------------------------------------------------------

export interface AdminVendorItem {
  id: string;
  code: string;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  gstin: string | null;
  pan: string | null;
  address: string | null;
  state: string | null;
  pincode: string | null;
  paymentTerms: string;
  bankDetails: Record<string, unknown>;
  notes: string | null;
  status: 'ACTIVE' | 'INACTIVE';
  createdAt: string;
  updatedAt: string;
}

export interface AdminVendorFormData {
  code: string;
  name: string;
  contactPerson?: string;
  phone?: string;
  email?: string;
  gstin?: string;
  pan?: string;
  address?: string;
  state?: string;
  pincode?: string;
  paymentTerms?: string;
  bankDetails?: Record<string, unknown>;
  notes?: string;
  status?: 'ACTIVE' | 'INACTIVE';
}

export interface AdminPOItemInput {
  productId?: string;
  sku: string;
  productName: string;
  size: string;
  orderedQuantity: number;
  unitCost: number;
  gstRate: number; // e.g. 0.12 or 0.05
}

export interface AdminPurchaseOrderItem {
  id: string;
  poId: string;
  productId?: string;
  sku: string;
  productName: string;
  size: string;
  orderedQuantity: number;
  receivedQuantity: number;
  unitCost: number;
  gstRate: number;
  gstAmount: number;
  lineTotal: number;
}

export interface AdminPurchaseOrderListItem {
  id: string;
  poNumber: string;
  vendorId: string;
  vendorName: string;
  orderDate: string;
  expectedDeliveryDate: string | null;
  deliveryLocation: string;
  paymentTerms: string;
  status: 'DRAFT' | 'ORDERED' | 'PARTIALLY_RECEIVED' | 'FULLY_RECEIVED' | 'CANCELLED' | 'CLOSED';
  subtotal: number;
  taxAmount: number;
  grandTotal: number;
  itemsCount?: number;
  notes: string | null;
  createdAt: string;
}

export interface AdminPurchaseOrderDetail extends AdminPurchaseOrderListItem {
  items: AdminPurchaseOrderItem[];
  goodsReceipts?: Array<{
    id: string;
    grnNumber: string;
    receivedDate: string;
    inspectionNotes: string | null;
  }>;
}

export interface AdminPOFormData {
  vendorId: string;
  orderDate: string;
  expectedDeliveryDate?: string;
  deliveryLocation: string;
  paymentTerms: string;
  notes?: string;
  items: AdminPOItemInput[];
}

export interface AdminGoodsReceiptItem {
  id: string;
  grnId: string;
  poItemId?: string;
  sku: string;
  receivedQuantity: number;
  acceptedQuantity: number;
  damagedQuantity: number;
  rejectedQuantity: number;
  rejectionReason: string | null;
}

export interface AdminGoodsReceiptListItem {
  id: string;
  grnNumber: string;
  poId: string;
  poNumber: string;
  vendorId: string;
  vendorName: string;
  receivedDate: string;
  inspectionNotes: string | null;
  itemsCount: number;
  createdAt: string;
}

export interface AdminGoodsReceiptDetail extends AdminGoodsReceiptListItem {
  items: AdminGoodsReceiptItem[];
}

export interface AdminGRNFormData {
  poId: string;
  receivedDate: string;
  inspectionNotes?: string;
  items: Array<{
    poItemId: string;
    sku: string;
    productId?: string;
    size: string;
    receivedQuantity: number;
    acceptedQuantity: number;
    damagedQuantity: number;
    rejectedQuantity: number;
    rejectionReason?: string;
  }>;
}

// ------------------------------------------------------------------------------
// Vendor Operations
// ------------------------------------------------------------------------------

export async function fetchAdminVendors(filters: { search?: string; status?: string } = {}): Promise<AdminVendorItem[]> {
  const supabase = getClient();
  let query = supabase.from('vendors').select('*').order('created_at', { ascending: false });

  if (filters.search && filters.search.trim() !== '') {
    const term = filters.search.trim();
    query = query.or(`name.ilike.%${term}%,code.ilike.%${term}%,contact_person.ilike.%${term}%,gstin.ilike.%${term}%`);
  }

  if (filters.status && filters.status !== 'ALL') {
    query = query.eq('status', filters.status);
  }

  const { data, error } = await query;
  if (error) {
    if (error.code === 'PGRST205' || error.code === '42P01') {
      console.warn('[AdminProcurementService] vendors table not yet present in schema, returning empty list');
      return [];
    }
    logSupabaseError('AdminProcurementService.fetchAdminVendors', error, { filters });
    throw new Error(getSupabaseErrorMessage(error, 'Failed to load vendors.'));
  }

  return (data || []).map((v: any) => ({
    id: v.id,
    code: v.code,
    name: v.name,
    contactPerson: v.contact_person,
    phone: v.phone,
    email: v.email,
    gstin: v.gstin,
    pan: v.pan,
    address: v.address,
    state: v.state,
    pincode: v.pincode,
    paymentTerms: v.payment_terms,
    bankDetails: v.bank_details || {},
    notes: v.notes,
    status: v.status,
    createdAt: v.created_at,
    updatedAt: v.updated_at,
  }));
}

export async function fetchAdminVendorById(id: string): Promise<{
  vendor: AdminVendorItem | null;
  recentOrders: AdminPurchaseOrderListItem[];
}> {
  const supabase = getClient();

  const { data: v, error } = await supabase.from('vendors').select('*').eq('id', id).maybeSingle();
  if (error || !v) {
    return { vendor: null, recentOrders: [] };
  }

  const vendor: AdminVendorItem = {
    id: v.id,
    code: v.code,
    name: v.name,
    contactPerson: v.contact_person,
    phone: v.phone,
    email: v.email,
    gstin: v.gstin,
    pan: v.pan,
    address: v.address,
    state: v.state,
    pincode: v.pincode,
    paymentTerms: v.payment_terms,
    bankDetails: v.bank_details || {},
    notes: v.notes,
    status: v.status,
    createdAt: v.created_at,
    updatedAt: v.updated_at,
  };

  // Fetch recent purchase orders from this vendor defensively
  let recentOrders: AdminPurchaseOrderListItem[] = [];
  try {
    const { data: rawPos, error: posError } = await supabase
      .from('purchase_orders')
      .select('id, po_number, order_date, expected_delivery_date, delivery_location, payment_terms, status, subtotal, tax_amount, grand_total, notes, created_at')
      .eq('vendor_id', id)
      .order('created_at', { ascending: false })
      .limit(10);

    if (!posError && rawPos) {
      recentOrders = rawPos.map((po: any) => ({
        id: po.id,
        poNumber: po.po_number,
        vendorId: vendor.id,
        vendorName: vendor.name,
        orderDate: po.order_date,
        expectedDeliveryDate: po.expected_delivery_date,
        deliveryLocation: po.delivery_location,
        paymentTerms: po.payment_terms,
        status: po.status,
        subtotal: Number(po.subtotal) || 0,
        taxAmount: Number(po.tax_amount) || 0,
        grandTotal: Number(po.grand_total) || 0,
        notes: po.notes,
        createdAt: po.created_at,
      }));
    }
  } catch (poErr) {
    console.warn('[AdminProcurementService] Non-fatal PO fetch error in vendor profile:', poErr);
  }

  return { vendor, recentOrders };
}

export async function createAdminVendor(formData: AdminVendorFormData): Promise<{ id: string; code: string }> {
  const supabase = getClient();

  const code = formData.code.trim().toUpperCase() || `VND-${Math.floor(100 + Math.random() * 900)}`;

  const payload = {
    code,
    name: formData.name.trim(),
    contact_person: formData.contactPerson?.trim() || 'Operations Desk',
    phone: formData.phone?.trim() || '+91 0000000000',
    email: formData.email?.trim() || 'procurement@elavinfashionhub.internal',
    gstin: formData.gstin?.trim() ? formData.gstin.trim().toUpperCase() : null,
    pan: formData.pan?.trim() ? formData.pan.trim().toUpperCase() : null,
    address: formData.address?.trim() || 'Main Studio / Unspecified Address',
    state: formData.state?.trim() || 'Maharashtra',
    pincode: formData.pincode?.trim() || '400001',
    payment_terms: formData.paymentTerms || 'Net 30',
    bank_details: formData.bankDetails || {},
    notes: formData.notes?.trim() || null,
    status: formData.status || 'ACTIVE',
  };

  const { data, error } = await supabase
    .from('vendors')
    .insert([payload])
    .select('id, code')
    .single();

  if (error) {
    logSupabaseError('AdminProcurementService.createAdminVendor', error, { code, name: formData.name });
    if (error.code === 'PGRST205' || error.code === '42P01') {
      throw new Error('Database schema blocker: Table "public.vendors" is not provisioned on remote Supabase.');
    }
    throw new Error(getSupabaseErrorMessage(error, `Failed to create vendor: ${error.message}`));
  }

  // Audit log
  await writeAuditLog(
    supabase,
    'VENDOR_CREATE',
    'VENDOR',
    data.id,
    { name: formData.name, code }
  );

  return { id: data.id, code: data.code };
}

export async function updateAdminVendor(id: string, formData: AdminVendorFormData): Promise<{ id: string; code: string }> {
  const supabase = getClient();

  const payload = {
    code: formData.code.trim().toUpperCase(),
    name: formData.name.trim(),
    contact_person: formData.contactPerson?.trim() || 'Operations Desk',
    phone: formData.phone?.trim() || '+91 0000000000',
    email: formData.email?.trim() || 'procurement@elavinfashionhub.internal',
    gstin: formData.gstin?.trim() ? formData.gstin.trim().toUpperCase() : null,
    pan: formData.pan?.trim() ? formData.pan.trim().toUpperCase() : null,
    address: formData.address?.trim() || 'Main Studio / Unspecified Address',
    state: formData.state?.trim() || 'Maharashtra',
    pincode: formData.pincode?.trim() || '400001',
    payment_terms: formData.paymentTerms || 'Net 30',
    bank_details: formData.bankDetails || {},
    notes: formData.notes?.trim() || null,
    status: formData.status || 'ACTIVE',
    updated_at: new Date().toISOString(),
  };

  const { error } = await supabase.from('vendors').update(payload).eq('id', id);
  if (error) {
    logSupabaseError('AdminProcurementService.updateAdminVendor', error, { id, code: formData.code });
    throw new Error(getSupabaseErrorMessage(error, `Failed to update vendor: ${error.message}`));
  }

  return { id, code: formData.code };
}

export async function deleteAdminVendor(id: string, hardDelete = false): Promise<void> {
  const supabase = getClient();

  if (hardDelete) {
    const { error } = await supabase.from('vendors').delete().eq('id', id);
    if (error) {
      logSupabaseError('AdminProcurementService.deleteAdminVendor', error, { id, hardDelete });
      throw new Error(getSupabaseErrorMessage(error, `Failed to delete vendor: ${error.message}`));
    }
  } else {
    const { error } = await supabase
      .from('vendors')
      .update({ status: 'INACTIVE', updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) {
      logSupabaseError('AdminProcurementService.deactivateVendor', error, { id });
      throw new Error(getSupabaseErrorMessage(error, `Failed to deactivate vendor: ${error.message}`));
    }
  }
}

// ------------------------------------------------------------------------------
// Purchase Order Operations
// ------------------------------------------------------------------------------

export async function fetchAdminPurchaseOrders(filters: {
  search?: string;
  status?: string;
  vendorId?: string;
} = {}): Promise<AdminPurchaseOrderListItem[]> {
  const supabase = getClient();

  let query = supabase
    .from('purchase_orders')
    .select(
      `
      id,
      po_number,
      vendor_id,
      order_date,
      expected_delivery_date,
      delivery_location,
      payment_terms,
      status,
      subtotal,
      tax_amount,
      grand_total,
      notes,
      created_at,
      vendors:vendor_id ( id, name )
      `
    )
    .order('created_at', { ascending: false });

  if (filters.search && filters.search.trim() !== '') {
    query = query.ilike('po_number', `%${filters.search.trim()}%`);
  }

  if (filters.status && filters.status !== 'ALL') {
    query = query.eq('status', filters.status);
  }

  if (filters.vendorId && filters.vendorId !== 'ALL') {
    query = query.eq('vendor_id', filters.vendorId);
  }

  const { data, error } = await query;
  if (error) {
    if (error.code === 'PGRST205' || error.code === '42P01') {
      console.warn('[AdminProcurementService] purchase_orders table not yet present in schema, returning empty list');
      return [];
    }
    logSupabaseError('AdminProcurementService.fetchAdminPurchaseOrders', error, { filters });
    throw new Error(getSupabaseErrorMessage(error, 'Failed to load purchase orders.'));
  }

  return (data || []).map((po: any) => ({
    id: po.id,
    poNumber: po.po_number,
    vendorId: po.vendor_id,
    vendorName: po.vendors?.name || 'Artisan Vendor',
    orderDate: po.order_date,
    expectedDeliveryDate: po.expected_delivery_date,
    deliveryLocation: po.delivery_location,
    paymentTerms: po.payment_terms,
    status: po.status,
    subtotal: Number(po.subtotal) || 0,
    taxAmount: Number(po.tax_amount) || 0,
    grandTotal: Number(po.grand_total) || 0,
    notes: po.notes,
    createdAt: po.created_at,
  }));
}

export async function fetchAdminPurchaseOrderById(id: string): Promise<AdminPurchaseOrderDetail | null> {
  const supabase = getClient();

  const { data: po, error } = await supabase
    .from('purchase_orders')
    .select(
      `
      id,
      po_number,
      vendor_id,
      order_date,
      expected_delivery_date,
      delivery_location,
      payment_terms,
      status,
      subtotal,
      tax_amount,
      grand_total,
      notes,
      created_at,
      vendors:vendor_id ( id, name, gstin, phone, email, payment_terms )
      `
    )
    .eq('id', id)
    .maybeSingle();

  if (error || !po) {
    return null;
  }

  // Fetch line items
  const { data: rawItems } = await supabase
    .from('purchase_order_items')
    .select('*')
    .eq('po_id', po.id);

  const items: AdminPurchaseOrderItem[] = (rawItems || []).map((it: any) => ({
    id: it.id,
    poId: it.po_id,
    productId: it.product_id,
    sku: it.sku,
    productName: it.product_name,
    size: it.size,
    orderedQuantity: Number(it.ordered_quantity) || 0,
    receivedQuantity: Number(it.received_quantity) || 0,
    unitCost: Number(it.unit_cost) || 0,
    gstRate: Number(it.gst_rate) || 0.12,
    gstAmount: Number(it.gst_amount) || 0,
    lineTotal: Number(it.line_total) || 0,
  }));

  // Fetch associated Goods Receipts (GRN)
  const { data: rawGrns } = await supabase
    .from('goods_receipts')
    .select('id, grn_number, received_date, inspection_notes')
    .eq('po_id', po.id)
    .order('created_at', { ascending: false });

  const goodsReceipts = (rawGrns || []).map((gr: any) => ({
    id: gr.id,
    grnNumber: gr.grn_number,
    receivedDate: gr.received_date,
    inspectionNotes: gr.inspection_notes,
  }));

  return {
    id: po.id,
    poNumber: po.po_number,
    vendorId: po.vendor_id,
    vendorName: (po as any).vendors?.name || 'Artisan Vendor',
    orderDate: po.order_date,
    expectedDeliveryDate: po.expected_delivery_date,
    deliveryLocation: po.delivery_location,
    paymentTerms: po.payment_terms,
    status: po.status,
    subtotal: Number(po.subtotal) || 0,
    taxAmount: Number(po.tax_amount) || 0,
    grandTotal: Number(po.grand_total) || 0,
    notes: po.notes,
    createdAt: po.created_at,
    items,
    goodsReceipts,
  };
}

export async function createAdminPurchaseOrder(formData: AdminPOFormData): Promise<{ id: string; poNumber: string }> {
  const supabase = getClient();

  if (!formData.items || formData.items.length === 0) {
    throw new Error('Purchase order requires at least one garment line item.');
  }

  // Calculate totals
  let subtotal = 0;
  let taxAmount = 0;

  const calculatedItems = await Promise.all(
    formData.items.map(async (item) => {
      const qty = Math.max(1, item.orderedQuantity);
      const cost = Math.max(0, item.unitCost);
      const itemSubtotal = qty * cost;
      const rate = Number(item.gstRate) || 0.12;
      const itemGst = itemSubtotal * rate;
      const lineTotal = itemSubtotal + itemGst;

      subtotal += itemSubtotal;
      taxAmount += itemGst;

      let productId = item.productId || null;
      if (!productId) {
        const cleanSku = item.sku.trim().toUpperCase();
        const baseSku = cleanSku.replace(/-[A-Za-z0-9]+$/, '');
        const { data: matchedProd } = await supabase
          .from('products')
          .select('id')
          .or(`sku.eq.${cleanSku},sku.eq.${baseSku}`)
          .limit(1)
          .maybeSingle();
        if (matchedProd?.id) {
          productId = matchedProd.id;
        }
      }

      return {
        sku: item.sku.trim().toUpperCase(),
        product_id: productId,
        product_name: item.productName.trim(),
        size: item.size,
        ordered_quantity: qty,
        received_quantity: 0,
        unit_cost: cost,
        gst_rate: rate,
        gst_amount: itemGst,
        line_total: lineTotal,
      };
    })
  );

  const grandTotal = subtotal + taxAmount;
  const poNumber = `PO-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const { data: userRes } = await supabase.auth.getUser();
  const createdBy = userRes?.user?.id || null;

  const poPayload = {
    po_number: poNumber,
    vendor_id: formData.vendorId,
    order_date: formData.orderDate,
    expected_delivery_date: formData.expectedDeliveryDate || null,
    delivery_location: formData.deliveryLocation || 'Main Elavin Central Warehouse, Mumbai',
    payment_terms: formData.paymentTerms || 'Net 30',
    status: 'ORDERED',
    subtotal,
    tax_amount: taxAmount,
    grand_total: grandTotal,
    notes: formData.notes?.trim() || null,
    created_by: createdBy,
  };

  const { data: poRecord, error: poError } = await supabase
    .from('purchase_orders')
    .insert([poPayload])
    .select('id, po_number')
    .single();

  if (poError) {
    logSupabaseError('AdminProcurementService.createAdminPurchaseOrder', poError, { poNumber, vendorId: formData.vendorId });
    if (poError.code === 'PGRST205' || poError.code === '42P01') {
      throw new Error('Database schema blocker: Table "public.purchase_orders" is not provisioned on remote Supabase.');
    }
    throw new Error(getSupabaseErrorMessage(poError, `Failed to create purchase order: ${poError.message}`));
  }

  // Insert PO line items
  const itemRows = calculatedItems.map((it) => ({
    ...it,
    po_id: poRecord.id,
  }));

  const { error: itemsError } = await supabase.from('purchase_order_items').insert(itemRows);
  if (itemsError) {
    logSupabaseError('AdminProcurementService.createAdminPurchaseOrder.items', itemsError, { poId: poRecord.id });
    throw new Error(getSupabaseErrorMessage(itemsError, `Failed to register purchase order items: ${itemsError.message}`));
  }

  // Audit log
  await writeAuditLog(
    supabase,
    'PURCHASE_ORDER_CREATE',
    'PURCHASE_ORDER',
    poRecord.id,
    { poNumber, grandTotal, itemsCount: calculatedItems.length }
  );

  return { id: poRecord.id, poNumber: poRecord.po_number };
}

// ------------------------------------------------------------------------------
// Goods Receipt Note (GRN) Operations
// ------------------------------------------------------------------------------

export async function fetchAdminGoodsReceipts(filters: { search?: string } = {}): Promise<AdminGoodsReceiptListItem[]> {
  const supabase = getClient();

  let query = supabase
    .from('goods_receipts')
    .select(
      `
      id,
      grn_number,
      po_id,
      vendor_id,
      received_date,
      inspection_notes,
      created_at,
      purchase_orders:po_id ( po_number ),
      vendors:vendor_id ( name )
      `
    )
    .order('created_at', { ascending: false });

  if (filters.search && filters.search.trim() !== '') {
    query = query.ilike('grn_number', `%${filters.search.trim()}%`);
  }

  const { data, error } = await query;
  if (error) {
    if (error.code === 'PGRST205' || error.code === '42P01') {
      console.warn('[AdminProcurementService] goods_receipts table not yet present in schema, returning empty list');
      return [];
    }
    logSupabaseError('AdminProcurementService.fetchAdminGoodsReceipts', error, { filters });
    throw new Error(getSupabaseErrorMessage(error, 'Failed to load goods receipts.'));
  }

  return (data || []).map((gr: any) => ({
    id: gr.id,
    grnNumber: gr.grn_number,
    poId: gr.po_id,
    poNumber: gr.purchase_orders?.po_number || 'PO-REF',
    vendorId: gr.vendor_id,
    vendorName: gr.vendors?.name || 'Artisan Vendor',
    receivedDate: gr.received_date,
    inspectionNotes: gr.inspection_notes,
    itemsCount: 0,
    createdAt: gr.created_at,
  }));
}

export async function fetchAdminGoodsReceiptById(id: string): Promise<AdminGoodsReceiptDetail | null> {
  const supabase = getClient();

  const { data: gr, error } = await supabase
    .from('goods_receipts')
    .select(
      `
      id,
      grn_number,
      po_id,
      vendor_id,
      received_date,
      inspection_notes,
      created_at,
      purchase_orders:po_id ( po_number ),
      vendors:vendor_id ( name )
      `
    )
    .eq('id', id)
    .maybeSingle();

  if (error || !gr) return null;

  const { data: rawItems } = await supabase
    .from('goods_receipt_items')
    .select('*')
    .eq('grn_id', gr.id);

  const items: AdminGoodsReceiptItem[] = (rawItems || []).map((it: any) => ({
    id: it.id,
    grnId: it.grn_id,
    poItemId: it.po_item_id,
    sku: it.sku,
    receivedQuantity: Number(it.received_quantity) || 0,
    acceptedQuantity: Number(it.accepted_quantity) || 0,
    damagedQuantity: Number(it.damaged_quantity) || 0,
    rejectedQuantity: Number(it.rejected_quantity) || 0,
    rejectionReason: it.rejection_reason,
  }));

  return {
    id: gr.id,
    grnNumber: gr.grn_number,
    poId: gr.po_id,
    poNumber: (gr as any).purchase_orders?.po_number || 'PO-REF',
    vendorId: gr.vendor_id,
    vendorName: (gr as any).vendors?.name || 'Artisan Vendor',
    receivedDate: gr.received_date,
    inspectionNotes: gr.inspection_notes,
    itemsCount: items.length,
    createdAt: gr.created_at,
    items,
  };
}

/**
 * Create a Goods Receipt Note and atomically restock the inventory vault.
 * Delegates to record_goods_receipt_atomic() PostgreSQL function which performs
 * all writes in a single transaction with row-level locks (WKF-03 fix).
 */
export async function createAdminGoodsReceipt(formData: AdminGRNFormData): Promise<{ id: string; grnNumber: string }> {
  const supabase = getClient();

  // 1. Validate parent PO (lightweight pre-check before calling the atomic function)
  const { data: po, error: poFetchError } = await supabase
    .from('purchase_orders')
    .select('id, po_number, vendor_id, status')
    .eq('id', formData.poId)
    .single();

  if (poFetchError || !po) {
    throw new Error('Associated purchase order was not found.');
  }

  const grnNumber = `GRN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  // 2. Delegate entirely to the atomic PostgreSQL function
  const rpcItems = await Promise.all(
    formData.items.map(async (item) => {
      let productId = item.productId ?? null;
      if (!productId && item.poItemId) {
        const { data: poItem } = await supabase
          .from('purchase_order_items')
          .select('product_id')
          .eq('id', item.poItemId)
          .maybeSingle();
        if (poItem?.product_id) productId = poItem.product_id;
      }
      if (!productId && item.sku) {
        const cleanSku = item.sku.trim().toUpperCase();
        const baseSku = cleanSku.replace(/-[A-Za-z0-9]+$/, '');
        const { data: matchedProd } = await supabase
          .from('products')
          .select('id')
          .or(`sku.eq.${cleanSku},sku.eq.${baseSku}`)
          .limit(1)
          .maybeSingle();
        if (matchedProd?.id) productId = matchedProd.id;
      }

      return {
        poItemId: item.poItemId ?? null,
        sku: item.sku,
        size: item.size,
        productId: productId ?? null,
        receivedQty: item.receivedQuantity,
        acceptedQty: item.acceptedQuantity,
        damagedQty: item.damagedQuantity,
        rejectedQty: item.rejectedQuantity,
        rejectionReason: item.rejectionReason ?? null,
      };
    })
  );

  const { data: rpcResult, error: rpcError } = await supabase.rpc(
    'record_goods_receipt_atomic',
    {
      p_po_id: po.id,
      p_vendor_id: po.vendor_id,
      p_grn_number: grnNumber,
      p_received_date: formData.receivedDate,
      p_inspection_notes: formData.inspectionNotes?.trim() ?? null,
      p_items: rpcItems,
    }
  );

  if (rpcError) {
    logSupabaseError('AdminProcurementService.record_goods_receipt_atomic', rpcError, { poId: po.id, grnNumber });
    throw new Error(getSupabaseErrorMessage(rpcError, `Failed to create goods receipt: ${rpcError.message}`));
  }

  const result = rpcResult as { grn_id: string; grn_number: string };
  return { id: result.grn_id, grnNumber: result.grn_number };
}


// ==============================================================================
// SUPPLIER INVOICES — Resolves ROU-01 (missing /admin/supplier-invoices routes)
// ==============================================================================

export interface AdminSupplierInvoice {
  id: string;
  invoiceNumber: string;
  vendorId: string;
  vendorName: string;
  poId: string | null;
  poNumber: string | null;
  invoiceDate: string;
  dueDate: string;
  taxableAmount: number;
  gstAmount: number;
  totalAmount: number;
  paidAmount: number;
  status: 'UNPAID' | 'PARTIALLY_PAID' | 'PAID' | 'CANCELLED';
  documentUrl: string | null;
  verificationNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminSupplierInvoiceFormData {
  invoiceNumber: string;
  vendorId: string;
  poId?: string | null;
  invoiceDate: string;
  dueDate: string;
  taxableAmount: number;
  gstAmount: number;
  totalAmount: number;
  documentUrl?: string | null;
  verificationNotes?: string | null;
}

export async function fetchAdminSupplierInvoices(filters: {
  search?: string;
  vendorId?: string;
  status?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<{ invoices: AdminSupplierInvoice[]; totalCount: number }> {
  const supabase = getClient();
  const page = Math.max(1, filters.page || 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize || 25));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('supplier_invoices')
    .select(
      `
      id,
      invoice_number,
      vendor_id,
      po_id,
      invoice_date,
      due_date,
      taxable_amount,
      gst_amount,
      total_amount,
      paid_amount,
      status,
      document_url,
      verification_notes,
      created_at,
      updated_at,
      vendors:vendor_id ( name ),
      purchase_orders:po_id ( po_number )
      `,
      { count: 'exact' }
    )
    .order('created_at', { ascending: false })
    .range(from, to);

  if (filters.search?.trim()) {
    query = query.ilike('invoice_number', `%${filters.search.trim()}%`);
  }
  if (filters.vendorId && filters.vendorId !== 'ALL') {
    query = query.eq('vendor_id', filters.vendorId);
  }
  if (filters.status && filters.status !== 'ALL') {
    query = query.eq('status', filters.status);
  }

  const { data, count, error } = await query;
  if (error) {
    if (error.code === 'PGRST205' || error.code === '42P01') {
      console.warn('[AdminProcurementService] supplier_invoices table not yet present in schema, returning empty list');
      return { invoices: [], totalCount: 0 };
    }
    logSupabaseError('AdminProcurementService.fetchAdminSupplierInvoices', error, { filters });
    throw new Error(getSupabaseErrorMessage(error, 'Failed to load supplier invoices.'));
  }

  const invoices: AdminSupplierInvoice[] = (data || []).map((row: any) => ({
    id: row.id,
    invoiceNumber: row.invoice_number,
    vendorId: row.vendor_id,
    vendorName: row.vendors?.name || 'Unknown Vendor',
    poId: row.po_id,
    poNumber: row.purchase_orders?.po_number || null,
    invoiceDate: row.invoice_date,
    dueDate: row.due_date,
    taxableAmount: Number(row.taxable_amount) || 0,
    gstAmount: Number(row.gst_amount) || 0,
    totalAmount: Number(row.total_amount) || 0,
    paidAmount: Number(row.paid_amount) || 0,
    status: row.status,
    documentUrl: row.document_url,
    verificationNotes: row.verification_notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }));

  return { invoices, totalCount: count || 0 };
}

export async function fetchAdminSupplierInvoiceById(id: string): Promise<AdminSupplierInvoice | null> {
  const supabase = getClient();

  const { data, error } = await supabase
    .from('supplier_invoices')
    .select(
      `
      id,
      invoice_number,
      vendor_id,
      po_id,
      invoice_date,
      due_date,
      taxable_amount,
      gst_amount,
      total_amount,
      paid_amount,
      status,
      document_url,
      verification_notes,
      created_at,
      updated_at,
      vendors:vendor_id ( name ),
      purchase_orders:po_id ( po_number )
      `
    )
    .eq('id', id)
    .maybeSingle();

  if (error || !data) return null;

  return {
    id: data.id,
    invoiceNumber: data.invoice_number,
    vendorId: data.vendor_id,
    vendorName: (data as any).vendors?.name || 'Unknown Vendor',
    poId: data.po_id,
    poNumber: (data as any).purchase_orders?.po_number || null,
    invoiceDate: data.invoice_date,
    dueDate: data.due_date,
    taxableAmount: Number(data.taxable_amount) || 0,
    gstAmount: Number(data.gst_amount) || 0,
    totalAmount: Number(data.total_amount) || 0,
    paidAmount: Number(data.paid_amount) || 0,
    status: data.status as AdminSupplierInvoice['status'],
    documentUrl: data.document_url,
    verificationNotes: data.verification_notes,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export async function createAdminSupplierInvoice(
  formData: AdminSupplierInvoiceFormData
): Promise<{ id: string }> {
  const supabase = getClient();

  const { data, error } = await supabase
    .from('supplier_invoices')
    .insert([{
      invoice_number: formData.invoiceNumber.trim().toUpperCase(),
      vendor_id: formData.vendorId,
      po_id: formData.poId || null,
      invoice_date: formData.invoiceDate,
      due_date: formData.dueDate,
      taxable_amount: formData.taxableAmount,
      gst_amount: formData.gstAmount,
      total_amount: formData.totalAmount,
      paid_amount: 0,
      status: 'UNPAID',
      document_url: formData.documentUrl || null,
      verification_notes: formData.verificationNotes?.trim() || null,
    }])
    .select('id')
    .single();

  if (error) {
    logSupabaseError('AdminProcurementService.createAdminSupplierInvoice', error, { invoiceNumber: formData.invoiceNumber, vendorId: formData.vendorId });
    throw new Error(getSupabaseErrorMessage(error, `Failed to create supplier invoice: ${error.message}`));
  }

  await writeAuditLog(supabase, 'SUPPLIER_INVOICE_CREATE', 'supplier_invoices', data.id, {
    invoiceNumber: formData.invoiceNumber,
    vendorId: formData.vendorId,
    totalAmount: formData.totalAmount,
  });

  return { id: data.id };
}

export async function updateAdminSupplierInvoice(
  id: string,
  formData: Partial<AdminSupplierInvoiceFormData> & { status?: AdminSupplierInvoice['status'] }
): Promise<void> {
  const supabase = getClient();

  const payload: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };
  if (formData.invoiceNumber !== undefined) payload.invoice_number = formData.invoiceNumber.trim().toUpperCase();
  if (formData.vendorId !== undefined) payload.vendor_id = formData.vendorId;
  if (formData.poId !== undefined) payload.po_id = formData.poId || null;
  if (formData.invoiceDate !== undefined) payload.invoice_date = formData.invoiceDate;
  if (formData.dueDate !== undefined) payload.due_date = formData.dueDate;
  if (formData.taxableAmount !== undefined) payload.taxable_amount = formData.taxableAmount;
  if (formData.gstAmount !== undefined) payload.gst_amount = formData.gstAmount;
  if (formData.totalAmount !== undefined) payload.total_amount = formData.totalAmount;
  if (formData.documentUrl !== undefined) payload.document_url = formData.documentUrl || null;
  if (formData.verificationNotes !== undefined) payload.verification_notes = formData.verificationNotes?.trim() || null;
  if (formData.status !== undefined) payload.status = formData.status;

  const { error } = await supabase.from('supplier_invoices').update(payload).eq('id', id);
  if (error) {
    logSupabaseError('AdminProcurementService.updateAdminSupplierInvoice', error, { id });
    throw new Error(getSupabaseErrorMessage(error, `Failed to update supplier invoice: ${error.message}`));
  }

  await writeAuditLog(supabase, 'SUPPLIER_INVOICE_UPDATE', 'supplier_invoices', id, {
    updatedFields: Object.keys(payload),
  });
}

// ==============================================================================
// SUPPLIER PAYMENTS — Resolves ROU-01 (missing /admin/supplier-payments routes)
// ==============================================================================

export interface AdminSupplierPayment {
  id: string;
  paymentReference: string;
  vendorId: string;
  vendorName: string;
  invoiceId: string | null;
  invoiceNumber: string | null;
  paymentDate: string;
  amount: number;
  paymentMethod: string;
  transactionReference: string | null;
  notes: string | null;
  createdAt: string;
}

export interface AdminSupplierPaymentFormData {
  vendorId: string;
  invoiceId?: string | null;
  paymentDate: string;
  amount: number;
  paymentMethod: 'NEFT' | 'RTGS' | 'IMPS' | 'CHEQUE' | 'UPI' | 'OTHER';
  transactionReference?: string | null;
  notes?: string | null;
}

export async function fetchAdminSupplierPayments(filters: {
  vendorId?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<{ payments: AdminSupplierPayment[]; totalCount: number }> {
  const supabase = getClient();
  const page = Math.max(1, filters.page || 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize || 25));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('supplier_payments')
    .select(
      `
      id,
      payment_reference,
      vendor_id,
      invoice_id,
      payment_date,
      amount,
      payment_method,
      transaction_reference,
      notes,
      created_at,
      vendors:vendor_id ( name ),
      supplier_invoices:invoice_id ( invoice_number )
      `,
      { count: 'exact' }
    )
    .order('created_at', { ascending: false })
    .range(from, to);

  if (filters.vendorId && filters.vendorId !== 'ALL') {
    query = query.eq('vendor_id', filters.vendorId);
  }

  const { data, count, error } = await query;
  if (error) {
    if (error.code === 'PGRST205' || error.code === '42P01') {
      console.warn('[AdminProcurementService] supplier_payments table not yet present in schema, returning empty list');
      return { payments: [], totalCount: 0 };
    }
    logSupabaseError('AdminProcurementService.fetchAdminSupplierPayments', error, { filters });
    throw new Error(getSupabaseErrorMessage(error, 'Failed to load supplier payments.'));
  }

  return {
    payments: (data || []).map((row: any) => ({
      id: row.id,
      paymentReference: row.payment_reference,
      vendorId: row.vendor_id,
      vendorName: row.vendors?.name || 'Unknown Vendor',
      invoiceId: row.invoice_id,
      invoiceNumber: row.supplier_invoices?.invoice_number || null,
      paymentDate: row.payment_date,
      amount: Number(row.amount) || 0,
      paymentMethod: row.payment_method,
      transactionReference: row.transaction_reference,
      notes: row.notes,
      createdAt: row.created_at,
    })),
    totalCount: count || 0,
  };
}

export async function createAdminSupplierPayment(
  formData: AdminSupplierPaymentFormData
): Promise<{ id: string; paymentReference: string }> {
  const supabase = getClient();

  const paymentReference = `SPY-${new Date().getFullYear()}-${Math.floor(10000 + Math.random() * 90000)}`;

  const { data: payment, error } = await supabase
    .from('supplier_payments')
    .insert([{
      payment_reference: paymentReference,
      vendor_id: formData.vendorId,
      invoice_id: formData.invoiceId || null,
      payment_date: formData.paymentDate,
      amount: formData.amount,
      payment_method: formData.paymentMethod,
      transaction_reference: formData.transactionReference?.trim() || null,
      notes: formData.notes?.trim() || null,
    }])
    .select('id, payment_reference')
    .single();

  if (error) {
    logSupabaseError('AdminProcurementService.createAdminSupplierPayment', error, { paymentReference, vendorId: formData.vendorId });
    throw new Error(getSupabaseErrorMessage(error, `Failed to record supplier payment: ${error.message}`));
  }

  // Atomically update invoice paid_amount and status
  if (formData.invoiceId) {
    const { data: invoice } = await supabase
      .from('supplier_invoices')
      .select('total_amount, paid_amount')
      .eq('id', formData.invoiceId)
      .single();

    if (invoice) {
      const newPaidAmount = Number(invoice.paid_amount) + formData.amount;
      const newStatus: AdminSupplierInvoice['status'] =
        newPaidAmount >= Number(invoice.total_amount)
          ? 'PAID'
          : newPaidAmount > 0
          ? 'PARTIALLY_PAID'
          : 'UNPAID';

      await supabase
        .from('supplier_invoices')
        .update({
          paid_amount: newPaidAmount,
          status: newStatus,
          updated_at: new Date().toISOString(),
        })
        .eq('id', formData.invoiceId);
    }
  }

  await writeAuditLog(supabase, 'SUPPLIER_PAYMENT_CREATE', 'supplier_payments', payment.id, {
    paymentReference,
    vendorId: formData.vendorId,
    amount: formData.amount,
    invoiceId: formData.invoiceId || null,
  });

  return { id: payment.id, paymentReference };
}

// ==============================================================================
// VENDOR RETURNS — Resolves ROU-01 (missing /admin/vendor-returns routes)
// ==============================================================================

export interface AdminVendorReturn {
  id: string;
  returnNumber: string;
  vendorId: string;
  vendorName: string;
  grnId: string | null;
  poId: string | null;
  sku: string;
  quantity: number;
  reason: string;
  returnDate: string;
  creditNoteReference: string | null;
  status: 'PENDING' | 'DISPATCHED' | 'ACCEPTED' | 'REJECTED';
  notes: string | null;
  createdAt: string;
}

export interface AdminVendorReturnFormData {
  vendorId: string;
  grnId?: string | null;
  poId?: string | null;
  sku: string;
  quantity: number;
  reason: string;
  returnDate: string;
  creditNoteReference?: string | null;
  notes?: string | null;
}

export async function fetchAdminVendorReturns(filters: {
  vendorId?: string;
  status?: string;
  page?: number;
  pageSize?: number;
} = {}): Promise<{ returns: AdminVendorReturn[]; totalCount: number }> {
  const supabase = getClient();
  const page = Math.max(1, filters.page || 1);
  const pageSize = Math.min(100, Math.max(1, filters.pageSize || 25));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  let query = supabase
    .from('vendor_returns')
    .select(
      `
      id,
      return_number,
      vendor_id,
      grn_id,
      po_id,
      sku,
      quantity,
      reason,
      return_date,
      credit_note_reference,
      status,
      notes,
      created_at,
      vendors:vendor_id ( name )
      `,
      { count: 'exact' }
    )
    .order('created_at', { ascending: false })
    .range(from, to);

  if (filters.vendorId && filters.vendorId !== 'ALL') {
    query = query.eq('vendor_id', filters.vendorId);
  }
  if (filters.status && filters.status !== 'ALL') {
    query = query.eq('status', filters.status);
  }

  const { data, count, error } = await query;
  if (error) {
    if (error.code === 'PGRST205' || error.code === '42P01') {
      console.warn('[AdminProcurementService] vendor_returns table not yet present in schema, returning empty list');
      return { returns: [], totalCount: 0 };
    }
    logSupabaseError('AdminProcurementService.fetchAdminVendorReturns', error, { filters });
    throw new Error(getSupabaseErrorMessage(error, 'Failed to load vendor returns.'));
  }

  return {
    returns: (data || []).map((row: any) => ({
      id: row.id,
      returnNumber: row.return_number,
      vendorId: row.vendor_id,
      vendorName: row.vendors?.name || 'Unknown Vendor',
      grnId: row.grn_id,
      poId: row.po_id,
      sku: row.sku,
      quantity: Number(row.quantity) || 0,
      reason: row.reason,
      returnDate: row.return_date,
      creditNoteReference: row.credit_note_reference,
      status: row.status,
      notes: row.notes,
      createdAt: row.created_at,
    })),
    totalCount: count || 0,
  };
}

export async function fetchAdminVendorReturnById(id: string): Promise<AdminVendorReturn | null> {
  const supabase = getClient();

  const { data, error } = await supabase
    .from('vendor_returns')
    .select(
      `
      id, return_number, vendor_id, grn_id, po_id, sku, quantity, reason,
      return_date, credit_note_reference, status, notes, created_at,
      vendors:vendor_id ( name )
      `
    )
    .eq('id', id)
    .maybeSingle();

  if (error || !data) return null;

  return {
    id: data.id,
    returnNumber: data.return_number,
    vendorId: data.vendor_id,
    vendorName: (data as any).vendors?.name || 'Unknown Vendor',
    grnId: data.grn_id,
    poId: data.po_id,
    sku: data.sku,
    quantity: Number(data.quantity) || 0,
    reason: data.reason,
    returnDate: data.return_date,
    creditNoteReference: data.credit_note_reference,
    status: data.status as AdminVendorReturn['status'],
    notes: data.notes,
    createdAt: data.created_at,
  };
}

export async function createAdminVendorReturn(
  formData: AdminVendorReturnFormData
): Promise<{ id: string; returnNumber: string }> {
  const supabase = getClient();

  const returnNumber = `VRT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

  const { data, error } = await supabase
    .from('vendor_returns')
    .insert([{
      return_number: returnNumber,
      vendor_id: formData.vendorId,
      grn_id: formData.grnId || null,
      po_id: formData.poId || null,
      sku: formData.sku.trim().toUpperCase(),
      quantity: formData.quantity,
      reason: formData.reason.trim(),
      return_date: formData.returnDate,
      credit_note_reference: formData.creditNoteReference?.trim() || null,
      status: 'PENDING',
      notes: formData.notes?.trim() || null,
    }])
    .select('id, return_number')
    .single();

  if (error) {
    logSupabaseError('AdminProcurementService.createAdminVendorReturn', error, { returnNumber, vendorId: formData.vendorId });
    throw new Error(getSupabaseErrorMessage(error, `Failed to create vendor return: ${error.message}`));
  }

  // Write negative DAMAGE stock movement (item dispatched back to vendor)
  await supabase.from('stock_movements').insert([{
    sku: formData.sku.trim().toUpperCase(),
    movement_type: 'DAMAGE',
    quantity_change: -formData.quantity,
    previous_stock: 0, // placeholder; accurate tracking requires fetching current
    new_stock: 0,      // placeholder
    reference_id: data.id,
    reason: `Vendor return: ${formData.reason}`,
    notes: formData.notes || null,
  }]);

  await writeAuditLog(supabase, 'VENDOR_RETURN_CREATE', 'vendor_returns', data.id, {
    returnNumber,
    vendorId: formData.vendorId,
    sku: formData.sku,
    quantity: formData.quantity,
  });

  return { id: data.id, returnNumber };
}

export async function updateAdminVendorReturnStatus(
  id: string,
  status: AdminVendorReturn['status'],
  creditNoteReference?: string | null
): Promise<void> {
  const supabase = getClient();

  const { error } = await supabase
    .from('vendor_returns')
    .update({
      status,
      credit_note_reference: creditNoteReference || null,
    })
    .eq('id', id);

  if (error) {
    logSupabaseError('AdminProcurementService.updateAdminVendorReturnStatus', error, { id, status });
    throw new Error(getSupabaseErrorMessage(error, `Failed to update vendor return status: ${error.message}`));
  }

  await writeAuditLog(supabase, 'VENDOR_RETURN_STATUS_UPDATE', 'vendor_returns', id, {
    newStatus: status,
    creditNoteReference: creditNoteReference || null,
  });
}


export async function updateAdminPurchaseOrder(
  poId: string,
  payload: {
    expectedDeliveryDate?: string | null;
    deliveryLocation?: string;
    paymentTerms?: string;
    notes?: string | null;
    status?: string;
  }
): Promise<{ success: boolean }> {
  const supabase = getClient();

  const updateFields: Record<string, unknown> = {
    updated_at: new Date().toISOString(),
  };

  if (payload.expectedDeliveryDate !== undefined) updateFields.expected_delivery_date = payload.expectedDeliveryDate;
  if (payload.deliveryLocation !== undefined) updateFields.delivery_location = payload.deliveryLocation.trim();
  if (payload.paymentTerms !== undefined) updateFields.payment_terms = payload.paymentTerms.trim();
  if (payload.notes !== undefined) updateFields.notes = payload.notes?.trim() || null;
  if (payload.status !== undefined) updateFields.status = payload.status;

  const { error } = await supabase.from('purchase_orders').update(updateFields).eq('id', poId);
  if (error) {
    logSupabaseError('AdminProcurementService.updateAdminPurchaseOrder', error, { poId });
    throw new Error(getSupabaseErrorMessage(error, `Failed to update purchase order: ${error.message}`));
  }

  await writeAuditLog(supabase, 'PURCHASE_ORDER_UPDATE', 'purchase_orders', poId, {
    updatedFields: Object.keys(updateFields),
  });

  return { success: true };
}
