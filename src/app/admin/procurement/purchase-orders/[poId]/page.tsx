'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Purchase Order Detail View (/admin/procurement/purchase-orders/[poId])
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Receipt,
  Building2,
  Calendar,
  MapPin,
  CreditCard,
  FileText,
  Truck,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
} from 'lucide-react';
import { AdminPageHeader, ErrorState } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminPurchaseOrderById,
  type AdminPurchaseOrderDetail,
} from '@/features/admin/services/admin-procurement-service';

export default function AdminPurchaseOrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const poId = params.poId as string;
  const canReceive = isSuperAdmin || hasPermission('PROCUREMENT_RECEIVE');

  const [order, setOrder] = useState<AdminPurchaseOrderDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    fetchAdminPurchaseOrderById(poId)
      .then((data) => {
        if (!isMounted) return;
        if (!data) {
          setError('Purchase order was not found in the procurement records.');
        } else {
          setOrder(data);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminPODetail] Load error:', err);
        setError('Failed to load purchase order dossier from Supabase.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [poId]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-[#E8E5DF]/50 animate-pulse w-1/3" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-40 bg-white border border-[#E8E5DF] animate-pulse" />
          <div className="h-40 bg-white border border-[#E8E5DF] animate-pulse" />
          <div className="h-40 bg-white border border-[#E8E5DF] animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <ErrorState
        title="Purchase Order Not Found"
        message={error || 'The requested purchase order record does not exist or has been removed.'}
        onRetry={() => router.push('/admin/procurement/purchase-orders')}
      />
    );
  }

  const isPendingReceipt = order.status === 'ORDERED' || order.status === 'PARTIALLY_RECEIVED';

  let statusBadgeClass = 'bg-zinc-100 text-zinc-600 border-zinc-200';
  if (order.status === 'FULLY_RECEIVED') {
    statusBadgeClass = 'bg-emerald-50 text-emerald-800 border-emerald-200';
  } else if (order.status === 'PARTIALLY_RECEIVED') {
    statusBadgeClass = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (order.status === 'ORDERED') {
    statusBadgeClass = 'bg-blue-50 text-blue-800 border-blue-200';
  } else if (order.status === 'CANCELLED') {
    statusBadgeClass = 'bg-red-50 text-red-700 border-red-200';
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <AdminPageHeader
        title={order.poNumber}
        subtitle={`Issued to ${order.vendorName} • Delivery destination: ${order.deliveryLocation}`}
        breadcrumbs={[
          { label: 'Procurement' },
          { label: 'Purchase Orders', href: '/admin/procurement/purchase-orders' },
          { label: order.poNumber },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/admin/procurement/purchase-orders"
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>All Orders</span>
            </Link>

            {canReceive && isPendingReceipt && (
              <Link
                href={`/admin/procurement/goods-receipts/new?poId=${order.id}`}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
              >
                <Receipt className="h-3.5 w-3.5" />
                <span>Receive Goods (Create GRN)</span>
              </Link>
            )}
          </div>
        }
      />

      {/* Dossier Information Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Supplier Info */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#706E6B]">
              Artisan Supplier
            </span>
            <Building2 className="h-4 w-4 text-[#9E8975]" />
          </div>

          <div className="space-y-2 text-xs">
            <div>
              <p className="text-sm font-semibold text-[#141413]">{order.vendorName}</p>
              <Link
                href={`/admin/procurement/vendors/${order.vendorId}`}
                className="inline-flex items-center gap-1 text-[11px] text-[#9E8975] hover:underline mt-0.5"
              >
                <span>View Supplier Profile</span>
                <ExternalLink className="h-2.5 w-2.5" />
              </Link>
            </div>

            <div className="pt-2 border-t border-[#E8E5DF] text-[#706E6B]">
              <p>
                Settlement Terms: <strong className="text-[#141413]">{order.paymentTerms}</strong>
              </p>
            </div>
          </div>
        </div>

        {/* Logistics & Dates */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#706E6B]">
              Logistics & Dates
            </span>
            <Calendar className="h-4 w-4 text-[#9E8975]" />
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#706E6B]">Order Date:</span>
              <span className="font-medium text-[#141413]">
                {new Date(order.orderDate).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-[#706E6B]">Expected Delivery:</span>
              <span className="font-medium text-[#141413]">
                {order.expectedDeliveryDate
                  ? new Date(order.expectedDeliveryDate).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })
                  : 'Flexible'}
              </span>
            </div>

            <div className="pt-2 border-t border-[#E8E5DF]">
              <span className="text-[#706E6B] block text-[10px] uppercase tracking-wider">
                Vault Destination:
              </span>
              <span className="text-[#141413] font-medium">{order.deliveryLocation}</span>
            </div>
          </div>
        </div>

        {/* Status & Financials */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#706E6B]">
              Contract Financials
            </span>
            <span
              className={`inline-flex items-center px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase border ${statusBadgeClass}`}
            >
              {order.status.replace('_', ' ')}
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between text-[#706E6B]">
              <span>Taxable Subtotal:</span>
              <span className="font-mono text-[#141413]">₹{order.subtotal.toLocaleString('en-IN')}</span>
            </div>

            <div className="flex justify-between text-[#706E6B]">
              <span>Statutory GST:</span>
              <span className="font-mono text-[#141413]">₹{order.taxAmount.toLocaleString('en-IN')}</span>
            </div>

            <div className="pt-2 border-t border-[#E8E5DF] flex justify-between items-baseline">
              <span className="font-semibold text-xs text-[#141413]">Grand Total:</span>
              <span className="font-mono text-base font-bold text-[#141413]">
                ₹{order.grandTotal.toLocaleString('en-IN')}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Sourcing Notes */}
      {order.notes && (
        <div className="bg-[#F4F1EA] border border-[#E8E5DF] p-4 text-xs text-[#141413]">
          <strong className="uppercase tracking-wider text-[10px] text-[#706E6B] block mb-1">
            Inspection Instructions & Notes
          </strong>
          {order.notes}
        </div>
      )}

      {/* Line Items Table */}
      <div className="bg-white border border-[#E8E5DF]">
        <div className="p-4 border-b border-[#E8E5DF] flex items-center justify-between">
          <h3 className="text-xs uppercase tracking-wider font-semibold text-[#141413]">
            Ordered Garment Lines ({order.items.length})
          </h3>
          <span className="text-xs text-[#706E6B]">
            All costs exclusive of statutory GST
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E8E5DF] bg-[#F4F1EA]/50 text-[#706E6B] uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-4 font-semibold">SKU</th>
                <th className="py-2.5 px-4 font-semibold">Garment / Description</th>
                <th className="py-2.5 px-4 font-semibold text-center">Size</th>
                <th className="py-2.5 px-4 font-semibold text-right">Ordered</th>
                <th className="py-2.5 px-4 font-semibold text-right">Received (GRN)</th>
                <th className="py-2.5 px-4 font-semibold text-right">Unit Cost</th>
                <th className="py-2.5 px-4 font-semibold text-right">GST Rate</th>
                <th className="py-2.5 px-4 font-semibold text-right">Line Total (INR)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E5DF]">
              {order.items.map((it) => {
                const isFullyReceived = it.receivedQuantity >= it.orderedQuantity;
                return (
                  <tr key={it.id} className="hover:bg-[#F4F1EA]/30 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-[#141413]">
                      {it.sku}
                    </td>
                    <td className="py-3 px-4 text-[#141413] font-medium">
                      {it.productName}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="inline-block px-2 py-0.5 text-[10px] bg-[#F4F1EA] text-[#141413] border border-[#E8E5DF] font-mono">
                        {it.size}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-right text-[#141413]">
                      {it.orderedQuantity}
                    </td>
                    <td className="py-3 px-4 font-mono text-right">
                      <span
                        className={`inline-flex items-center gap-1 font-semibold ${
                          isFullyReceived
                            ? 'text-emerald-700'
                            : it.receivedQuantity > 0
                            ? 'text-amber-700'
                            : 'text-[#706E6B]'
                        }`}
                      >
                        {it.receivedQuantity} / {it.orderedQuantity}
                        {isFullyReceived && <CheckCircle2 className="h-3 w-3 text-emerald-600" />}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono text-right text-[#141413]">
                      ₹{it.unitCost.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 font-mono text-right text-[#706E6B]">
                      {Math.round(it.gstRate * 100)}%
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-right text-[#141413]">
                      ₹{it.lineTotal.toLocaleString('en-IN')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Associated Goods Receipt Notes (GRN) History */}
      <div className="bg-white border border-[#E8E5DF]">
        <div className="p-4 border-b border-[#E8E5DF] flex items-center justify-between">
          <div>
            <h3 className="text-xs uppercase tracking-wider font-semibold text-[#141413]">
              Inspection & Goods Receipts (GRN) History ({order.goodsReceipts?.length || 0})
            </h3>
            <p className="text-xs text-[#706E6B] mt-0.5">
              Goods Receipt Notes generated when deliveries arrive at the Elavin Central Warehouse
            </p>
          </div>

          {canReceive && isPendingReceipt && (
            <Link
              href={`/admin/procurement/goods-receipts/new?poId=${order.id}`}
              className="inline-flex items-center gap-1.5 text-xs text-[#141413] hover:text-[#9E8975] font-medium"
            >
              <Receipt className="h-3.5 w-3.5" />
              <span>Record New Delivery (GRN)</span>
            </Link>
          )}
        </div>

        {(!order.goodsReceipts || order.goodsReceipts.length === 0) ? (
          <div className="p-8 text-center text-xs text-[#706E6B]">
            No goods receipts have been logged against this purchase order yet.
          </div>
        ) : (
          <div className="divide-y divide-[#E8E5DF]">
            {order.goodsReceipts.map((gr) => (
              <div
                key={gr.id}
                className="p-4 flex items-center justify-between hover:bg-[#F4F1EA]/30 transition-colors text-xs"
              >
                <div>
                  <Link
                    href={`/admin/procurement/goods-receipts/${gr.id}`}
                    className="font-mono font-semibold text-[#141413] hover:text-[#9E8975] hover:underline"
                  >
                    {gr.grnNumber}
                  </Link>
                  <p className="text-[#706E6B] mt-0.5">
                    Received on{' '}
                    {new Date(gr.receivedDate).toLocaleDateString('en-IN', {
                      day: '2-digit',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </p>
                  {gr.inspectionNotes && (
                    <p className="text-[#706E6B] italic mt-0.5">
                      Notes: {gr.inspectionNotes}
                    </p>
                  )}
                </div>

                <Link
                  href={`/admin/procurement/goods-receipts/${gr.id}`}
                  className="inline-flex items-center gap-1 text-xs text-[#706E6B] hover:text-[#141413] font-medium"
                >
                  <span>Inspection Record</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
