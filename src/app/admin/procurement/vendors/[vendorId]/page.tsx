'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Supplier Detail View (/admin/procurement/vendors/[vendorId])
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
  Phone,
  Mail,
  MapPin,
  CreditCard,
  FileText,
  Edit2,
  Plus,
  Truck,
  Calendar,
  ExternalLink,
} from 'lucide-react';
import { AdminPageHeader, StatusBadge, ErrorState } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminVendorById,
  type AdminVendorItem,
  type AdminPurchaseOrderListItem,
} from '@/features/admin/services/admin-procurement-service';

export default function AdminVendorDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const vendorId = params.vendorId as string;
  const canManage = isSuperAdmin || hasPermission('PROCUREMENT_CREATE');

  const [vendor, setVendor] = useState<AdminVendorItem | null>(null);
  const [recentOrders, setRecentOrders] = useState<AdminPurchaseOrderListItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    fetchAdminVendorById(vendorId)
      .then((res) => {
        if (!isMounted) return;
        if (!res.vendor) {
          setError('Supplier was not found in the procurement directory.');
        } else {
          setVendor(res.vendor);
          setRecentOrders(res.recentOrders);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminVendorDetail] Load error:', err);
        setError('Failed to retrieve supplier dossier from Supabase.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [vendorId]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 bg-[#E8E5DF]/50 animate-pulse w-1/3" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-48 bg-white border border-[#E8E5DF] animate-pulse" />
          <div className="h-48 bg-white border border-[#E8E5DF] animate-pulse" />
          <div className="h-48 bg-white border border-[#E8E5DF] animate-pulse" />
        </div>
      </div>
    );
  }

  if (error || !vendor) {
    return (
      <ErrorState
        title="Supplier Not Found"
        message={error || 'The requested supplier record does not exist or has been removed.'}
        onRetry={() => router.push('/admin/procurement/vendors')}
      />
    );
  }

  const bank = (vendor.bankDetails as Record<string, string>) || {};

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <AdminPageHeader
        title={vendor.name}
        subtitle={`Artisan Supplier Code: ${vendor.code} • Sourced in ${vendor.state || 'India'}`}
        breadcrumbs={[
          { label: 'Procurement' },
          { label: 'Vendors', href: '/admin/procurement/vendors' },
          { label: vendor.name },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/admin/procurement/vendors"
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Vendors Directory</span>
            </Link>

            {canManage && (
              <>
                <Link
                  href={`/admin/procurement/vendors/${vendor.id}/edit`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 border border-[#E8E5DF] bg-white text-xs uppercase tracking-wider font-medium text-[#141413] hover:bg-[#F4F1EA] transition-colors"
                >
                  <Edit2 className="h-3.5 w-3.5" />
                  <span>Edit Supplier</span>
                </Link>

                <Link
                  href={`/admin/procurement/purchase-orders/new?vendorId=${vendor.id}`}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Issue Purchase Order</span>
                </Link>
              </>
            )}
          </div>
        }
      />

      {/* Dossier Information Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Contact & Status */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#706E6B]">
              Profile & Contact
            </span>
            <span
              className={`inline-flex items-center px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase ${
                vendor.status === 'ACTIVE'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-zinc-100 text-zinc-600 border border-zinc-200'
              }`}
            >
              {vendor.status}
            </span>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <p className="text-[#706E6B] uppercase tracking-wider text-[10px]">Contact Person</p>
              <p className="font-medium text-[#141413] text-sm mt-0.5">
                {vendor.contactPerson || 'Not provided'}
              </p>
            </div>

            <div className="flex items-center gap-2 text-[#141413]">
              <Phone className="h-3.5 w-3.5 text-[#9E8975]" />
              <span>{vendor.phone || 'No phone registered'}</span>
            </div>

            <div className="flex items-center gap-2 text-[#141413]">
              <Mail className="h-3.5 w-3.5 text-[#9E8975]" />
              <span>{vendor.email || 'No email registered'}</span>
            </div>

            <div className="pt-2 border-t border-[#E8E5DF] text-[#706E6B]">
              <span>Settlement Terms: </span>
              <strong className="text-[#141413]">{vendor.paymentTerms}</strong>
            </div>
          </div>
        </div>

        {/* Statutory & Location */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#706E6B]">
              Statutory & Location
            </span>
            <span className="font-mono text-xs text-[#9E8975]">{vendor.code}</span>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <p className="text-[#706E6B] uppercase tracking-wider text-[10px]">Indian GSTIN</p>
              <p className="font-mono font-medium text-[#141413] text-sm mt-0.5">
                {vendor.gstin || 'UNREGISTERED'}
              </p>
            </div>

            <div>
              <p className="text-[#706E6B] uppercase tracking-wider text-[10px]">PAN</p>
              <p className="font-mono text-[#141413] mt-0.5">{vendor.pan || '—'}</p>
            </div>

            <div className="flex items-start gap-2 pt-2 border-t border-[#E8E5DF] text-[#141413]">
              <MapPin className="h-3.5 w-3.5 text-[#9E8975] mt-0.5 shrink-0" />
              <div>
                <p>{vendor.address || 'Address not recorded'}</p>
                <p className="text-[#706E6B] mt-0.5">
                  {vendor.state} {vendor.pincode ? `• PIN ${vendor.pincode}` : ''}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Banking Coordinates */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#706E6B]">
              Commercial Settlement
            </span>
            <CreditCard className="h-4 w-4 text-[#9E8975]" />
          </div>

          <div className="space-y-2 text-xs">
            <div>
              <p className="text-[#706E6B] uppercase tracking-wider text-[10px]">Bank Name</p>
              <p className="font-medium text-[#141413]">{bank.bankName || 'Not recorded'}</p>
            </div>

            <div>
              <p className="text-[#706E6B] uppercase tracking-wider text-[10px]">Account Holder</p>
              <p className="text-[#141413]">{bank.accountHolder || vendor.name}</p>
            </div>

            <div>
              <p className="text-[#706E6B] uppercase tracking-wider text-[10px]">Account Number</p>
              <p className="font-mono text-[#141413]">{bank.accountNumber || '—'}</p>
            </div>

            <div>
              <p className="text-[#706E6B] uppercase tracking-wider text-[10px]">IFSC Code</p>
              <p className="font-mono font-medium text-[#141413]">{bank.ifsc || '—'}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Sourcing Notes */}
      {vendor.notes && (
        <div className="bg-[#F4F1EA] border border-[#E8E5DF] p-4 text-xs text-[#141413]">
          <strong className="uppercase tracking-wider text-[10px] text-[#706E6B] block mb-1">
            Artisan Quality & Sourcing Notes
          </strong>
          {vendor.notes}
        </div>
      )}

      {/* Recent Purchase Orders from this Vendor */}
      <div className="bg-white border border-[#E8E5DF]">
        <div className="p-4 border-b border-[#E8E5DF] flex items-center justify-between">
          <div>
            <h3 className="text-xs uppercase tracking-wider font-semibold text-[#141413]">
              Issued Purchase Orders ({recentOrders.length})
            </h3>
            <p className="text-xs text-[#706E6B] mt-0.5">
              History of fabric procurement contracts and goods batches with this vendor
            </p>
          </div>

          {canManage && (
            <Link
              href={`/admin/procurement/purchase-orders/new?vendorId=${vendor.id}`}
              className="inline-flex items-center gap-1.5 text-xs text-[#141413] hover:text-[#9E8975] font-medium"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Issue New PO</span>
            </Link>
          )}
        </div>

        {recentOrders.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#706E6B]">
            No purchase orders have been issued to this vendor yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E8E5DF] bg-[#F4F1EA]/50 text-[#706E6B] uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-4 font-semibold">PO Number</th>
                  <th className="py-2.5 px-4 font-semibold">Order Date</th>
                  <th className="py-2.5 px-4 font-semibold">Expected Delivery</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Grand Total (INR)</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E5DF]">
                {recentOrders.map((po) => (
                  <tr key={po.id} className="hover:bg-[#F4F1EA]/30 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-[#141413]">
                      <Link
                        href={`/admin/procurement/purchase-orders/${po.id}`}
                        className="hover:text-[#9E8975] hover:underline"
                      >
                        {po.poNumber}
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-[#706E6B]">
                      {new Date(po.orderDate).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3 px-4 text-[#706E6B]">
                      {po.expectedDeliveryDate
                        ? new Date(po.expectedDeliveryDate).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '—'}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase ${
                          po.status === 'FULLY_RECEIVED'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : po.status === 'PARTIALLY_RECEIVED'
                            ? 'bg-amber-50 text-amber-800 border border-amber-200'
                            : po.status === 'ORDERED'
                            ? 'bg-blue-50 text-blue-800 border border-blue-200'
                            : 'bg-zinc-100 text-zinc-600 border border-zinc-200'
                        }`}
                      >
                        {po.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-medium text-right text-[#141413]">
                      ₹{po.grandTotal.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/admin/procurement/purchase-orders/${po.id}`}
                        className="inline-flex items-center gap-1 text-xs text-[#706E6B] hover:text-[#141413]"
                      >
                        <span>View</span>
                        <ExternalLink className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
