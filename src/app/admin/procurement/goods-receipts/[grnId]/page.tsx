'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Goods Receipt Detail View (/admin/procurement/goods-receipts/[grnId])
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Receipt,
  Boxes,
  FileText,
  Building2,
  Calendar,
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  ShieldCheck,
} from 'lucide-react';
import { AdminPageHeader, ErrorState } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminGoodsReceiptById,
  type AdminGoodsReceiptDetail,
} from '@/features/admin/services/admin-procurement-service';

export default function AdminGoodsReceiptDetailPage() {
  const params = useParams();
  const router = useRouter();

  const grnId = params.grnId as string;

  const [grn, setGrn] = useState<AdminGoodsReceiptDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    fetchAdminGoodsReceiptById(grnId)
      .then((data) => {
        if (!isMounted) return;
        if (!data) {
          setError('Goods Receipt Note was not found in procurement records.');
        } else {
          setGrn(data);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminGRNDetail] Load failed:', err);
        setError('Failed to retrieve Goods Receipt dossier from Supabase.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [grnId]);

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

  if (error || !grn) {
    return (
      <ErrorState
        title="GRN Record Not Found"
        message={error || 'The requested Goods Receipt record does not exist or has been removed.'}
        onRetry={() => router.push('/admin/procurement/goods-receipts')}
      />
    );
  }

  const totalDelivered = grn.items.reduce((acc, it) => acc + it.receivedQuantity, 0);
  const totalAccepted = grn.items.reduce((acc, it) => acc + it.acceptedQuantity, 0);
  const totalDamaged = grn.items.reduce((acc, it) => acc + it.damagedQuantity, 0);
  const totalRejected = grn.items.reduce((acc, it) => acc + it.rejectedQuantity, 0);

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <AdminPageHeader
        title={grn.grnNumber}
        subtitle={`Vault intake inspection record for Purchase Order ${grn.poNumber} • Sourced from ${grn.vendorName}`}
        breadcrumbs={[
          { label: 'Procurement' },
          { label: 'Goods Receipts', href: '/admin/procurement/goods-receipts' },
          { label: grn.grnNumber },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/admin/procurement/goods-receipts"
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>All Receipts</span>
            </Link>

            <Link
              href={`/admin/procurement/purchase-orders/${grn.poId}`}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs uppercase tracking-wider font-medium text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>View Parent PO</span>
            </Link>

            <Link
              href="/admin/inventory"
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
            >
              <Boxes className="h-3.5 w-3.5" />
              <span>View Vault Balances</span>
            </Link>
          </div>
        }
      />

      {/* Dossier Information Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* PO & Supplier */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#706E6B]">
              Procurement Origin
            </span>
            <Building2 className="h-4 w-4 text-[#9E8975]" />
          </div>

          <div className="space-y-2 text-xs">
            <div>
              <span className="text-[#706E6B] text-[10px] uppercase tracking-wider block">
                Artisan Supplier
              </span>
              <Link
                href={`/admin/procurement/vendors/${grn.vendorId}`}
                className="font-medium text-sm text-[#141413] hover:text-[#9E8975] hover:underline"
              >
                {grn.vendorName}
              </Link>
            </div>

            <div className="pt-2 border-t border-[#E8E5DF]">
              <span className="text-[#706E6B] text-[10px] uppercase tracking-wider block">
                Parent Purchase Order
              </span>
              <Link
                href={`/admin/procurement/purchase-orders/${grn.poId}`}
                className="font-mono text-[#9E8975] font-semibold hover:underline inline-flex items-center gap-1 mt-0.5"
              >
                <span>{grn.poNumber}</span>
                <ExternalLink className="h-2.5 w-2.5" />
              </Link>
            </div>
          </div>
        </div>

        {/* Inspection Date & Quality Status */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#706E6B]">
              Intake Inspection
            </span>
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#706E6B]">Receipt Date:</span>
              <span className="font-medium text-[#141413]">
                {new Date(grn.receivedDate).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-[#706E6B]">Logged At:</span>
              <span className="text-[#141413]">
                {new Date(grn.createdAt).toLocaleTimeString('en-IN', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>

            <div className="pt-2 border-t border-[#E8E5DF]">
              <span className="inline-flex items-center gap-1 text-emerald-800 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Inventory Ledger Credited</span>
              </span>
            </div>
          </div>
        </div>

        {/* Quantities Count */}
        <div className="bg-[#F4F1EA] border border-[#E8E5DF] p-6 space-y-3">
          <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#141413]">
              Intake Batch Summary
            </span>
            <span className="font-mono font-semibold text-xs text-[#141413]">
              {totalDelivered} Units Total
            </span>
          </div>

          <div className="space-y-2 text-xs">
            <div className="flex justify-between text-emerald-800 font-medium">
              <span>Accepted & Restocked:</span>
              <span className="font-mono font-bold text-sm">{totalAccepted} units</span>
            </div>

            <div className="flex justify-between text-amber-800">
              <span>Transit Damaged:</span>
              <span className="font-mono">{totalDamaged} units</span>
            </div>

            <div className="flex justify-between text-red-800">
              <span>QC Rejected:</span>
              <span className="font-mono">{totalRejected} units</span>
            </div>
          </div>
        </div>
      </div>

      {/* QC Remarks */}
      {grn.inspectionNotes && (
        <div className="bg-white border border-[#E8E5DF] p-4 text-xs text-[#141413]">
          <strong className="uppercase tracking-wider text-[10px] text-[#706E6B] block mb-1">
            Quality Inspection Remarks
          </strong>
          {grn.inspectionNotes}
        </div>
      )}

      {/* Inspected Items Table */}
      <div className="bg-white border border-[#E8E5DF]">
        <div className="p-4 border-b border-[#E8E5DF] flex items-center justify-between">
          <h3 className="text-xs uppercase tracking-wider font-semibold text-[#141413]">
            Inspected Line Items ({grn.items.length})
          </h3>
          <span className="text-xs text-[#706E6B]">
            All accepted units reflected in available inventory balance
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E8E5DF] bg-[#F4F1EA]/50 text-[#706E6B] uppercase tracking-wider text-[10px]">
                <th className="py-2.5 px-4 font-semibold">Garment SKU</th>
                <th className="py-2.5 px-4 font-semibold text-right">Delivered</th>
                <th className="py-2.5 px-4 font-semibold text-right text-emerald-800">
                  Accepted (Restocked)
                </th>
                <th className="py-2.5 px-4 font-semibold text-right text-amber-800">Damaged</th>
                <th className="py-2.5 px-4 font-semibold text-right text-red-800">Rejected</th>
                <th className="py-2.5 px-4 font-semibold">QC Rejection Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E8E5DF]">
              {grn.items.map((it) => (
                <tr key={it.id} className="hover:bg-[#F4F1EA]/30 transition-colors">
                  <td className="py-3 px-4 font-mono font-semibold text-[#141413]">
                    {it.sku}
                  </td>
                  <td className="py-3 px-4 font-mono text-right text-[#706E6B]">
                    {it.receivedQuantity}
                  </td>
                  <td className="py-3 px-4 font-mono text-right text-emerald-800 font-semibold bg-emerald-50/20">
                    +{it.acceptedQuantity}
                  </td>
                  <td className="py-3 px-4 font-mono text-right text-amber-800">
                    {it.damagedQuantity}
                  </td>
                  <td className="py-3 px-4 font-mono text-right text-red-800">
                    {it.rejectedQuantity}
                  </td>
                  <td className="py-3 px-4 text-[#706E6B]">
                    {it.rejectionReason || 'Passed quality audit'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
