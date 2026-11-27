'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Vendor Return Details (/admin/vendor-returns/[returnId])
// ==============================================================================

import React, { useState, useEffect, useCallback, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Building,
  PackageX,
  Truck,
  CheckCircle2,
  XCircle,
  FileText,
} from 'lucide-react';
import { AdminPageHeader, StatusBadge, ErrorState } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminVendorReturnById,
  updateAdminVendorReturnStatus,
  type AdminVendorReturn,
} from '@/features/admin/services/admin-procurement-service';
import { useToast } from '@/components/shared';

interface PageProps {
  params: Promise<{ returnId: string }>;
}

export default function VendorReturnDetailPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const returnId = resolvedParams.returnId;

  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const canManage = isSuperAdmin || hasPermission('PROCUREMENT_CREATE');

  const [vendorReturn, setVendorReturn] = useState<AdminVendorReturn | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isUpdating, setIsUpdating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(() => {
    fetchAdminVendorReturnById(returnId)
      .then((data) => {
        if (!data) {
          setError('Vendor return not found.');
        } else {
          setVendorReturn(data);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load vendor return:', err);
        setError('Failed to load return details.');
        setIsLoading(false);
      });
  }, [returnId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (newStatus: AdminVendorReturn['status']) => {
    if (!vendorReturn) return;
    setIsUpdating(true);
    try {
      await updateAdminVendorReturnStatus(vendorReturn.id, newStatus, vendorReturn.creditNoteReference);
      toast.success(`Return status updated to ${newStatus}.`);
      loadData();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update status';
      toast.error(msg);
    } finally {
      setIsUpdating(false);
    }
  };

  if (isLoading) {
    return <div className="p-8 text-center text-[#706E6B]">Loading vendor return...</div>;
  }

  if (error || !vendorReturn) {
    return (
      <ErrorState
        title="Return Not Found"
        message={error || 'The requested vendor return does not exist.'}
        onRetry={() => router.push('/admin/vendor-returns')}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <AdminPageHeader
        title={`Return: ${vendorReturn.returnNumber}`}
        subtitle={`Artisan return dispatch for ${vendorReturn.vendorName}`}
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Vendor Returns', href: '/admin/vendor-returns' },
          { label: vendorReturn.returnNumber, href: `/admin/vendor-returns/${vendorReturn.id}` },
        ]}
        actions={
          <div className="flex items-center gap-3">
            <Link
              href="/admin/vendor-returns"
              className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] rounded text-sm text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              All Returns
            </Link>
          </div>
        }
      />

      {/* Header Stat Box */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E8E5DF] rounded-lg p-4 shadow-sm">
          <span className="text-xs uppercase text-[#706E6B] font-semibold">SKU & Quantity</span>
          <p className="text-xl font-bold text-red-700 mt-1">
            -{vendorReturn.quantity} units
          </p>
          <span className="text-xs font-mono font-semibold text-[#141413]">{vendorReturn.sku}</span>
        </div>

        <div className="bg-white border border-[#E8E5DF] rounded-lg p-4 shadow-sm">
          <span className="text-xs uppercase text-[#706E6B] font-semibold">Status</span>
          <div className="mt-2">
            <StatusBadge status={vendorReturn.status} type="return" />
          </div>
        </div>

        <div className="bg-white border border-[#E8E5DF] rounded-lg p-4 shadow-sm">
          <span className="text-xs uppercase text-[#706E6B] font-semibold">Return Date</span>
          <p className="text-base font-semibold text-[#141413] mt-1">{vendorReturn.returnDate}</p>
          <span className="text-xs text-[#706E6B]">Credit Ref: {vendorReturn.creditNoteReference || 'None'}</span>
        </div>
      </div>

      {/* Details Box */}
      <div className="bg-white border border-[#E8E5DF] rounded-lg p-6 shadow-sm space-y-6">
        <h3 className="text-base font-semibold text-[#141413]">Return Information</h3>
        <dl className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 text-sm">
          <div>
            <dt className="text-xs text-[#706E6B] uppercase font-semibold">Vendor</dt>
            <dd className="font-medium text-[#141413] mt-0.5 flex items-center gap-2">
              <Building className="w-4 h-4 text-[#9E8975]" />
              <Link
                href={`/admin/procurement/vendors/${vendorReturn.vendorId}`}
                className="hover:underline text-[#141413]"
              >
                {vendorReturn.vendorName}
              </Link>
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#706E6B] uppercase font-semibold">Reason for Return</dt>
            <dd className="font-medium text-[#141413] mt-0.5">{vendorReturn.reason}</dd>
          </div>

          <div>
            <dt className="text-xs text-[#706E6B] uppercase font-semibold">Credit Note / Debit Note Ref</dt>
            <dd className="font-mono text-sm text-[#141413] mt-0.5">
              {vendorReturn.creditNoteReference || 'Pending issuance by vendor'}
            </dd>
          </div>

          <div>
            <dt className="text-xs text-[#706E6B] uppercase font-semibold">Created At</dt>
            <dd className="text-xs text-[#706E6B] mt-0.5">
              {new Date(vendorReturn.createdAt).toLocaleString('en-IN')}
            </dd>
          </div>
        </dl>

        {vendorReturn.notes && (
          <div className="pt-4 border-t border-[#E8E5DF]">
            <h4 className="text-xs uppercase text-[#706E6B] font-semibold mb-1">Dispatch & Inspection Notes</h4>
            <p className="text-sm text-[#141413] bg-[#F4F1EA] p-3 rounded">
              {vendorReturn.notes}
            </p>
          </div>
        )}

        {/* Workflow Action Buttons */}
        {canManage && (
          <div className="pt-6 border-t border-[#E8E5DF] flex items-center gap-3">
            <span className="text-xs font-semibold text-[#706E6B] uppercase mr-2">Update Workflow:</span>
            {vendorReturn.status === 'PENDING' && (
              <button
                onClick={() => handleStatusChange('DISPATCHED')}
                disabled={isUpdating}
                className="inline-flex items-center gap-2 px-3 py-1.5 bg-[#141413] text-white text-xs font-medium rounded hover:bg-[#2A2927] transition-colors disabled:opacity-50"
              >
                <Truck className="w-3.5 h-3.5" />
                Mark as Dispatched to Vendor
              </button>
            )}

            {(vendorReturn.status === 'PENDING' || vendorReturn.status === 'DISPATCHED') && (
              <>
                <button
                  onClick={() => handleStatusChange('ACCEPTED')}
                  disabled={isUpdating}
                  className="inline-flex items-center gap-2 px-3 py-1.5 bg-emerald-700 text-white text-xs font-medium rounded hover:bg-emerald-800 transition-colors disabled:opacity-50"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Mark Accepted by Vendor
                </button>
                <button
                  onClick={() => handleStatusChange('REJECTED')}
                  disabled={isUpdating}
                  className="inline-flex items-center gap-2 px-3 py-1.5 border border-red-300 text-red-700 text-xs font-medium rounded hover:bg-red-50 transition-colors disabled:opacity-50"
                >
                  <XCircle className="w-3.5 h-3.5" />
                  Mark Rejected by Vendor
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
