'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Customer Dossier & Purchase History (/admin/customers/[id])
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Users,
  Edit2,
  Mail,
  Phone,
  MapPin,
  Calendar,
  CreditCard,
  ShoppingCart,
  TrendingUp,
  AlertTriangle,
  ShieldCheck,
  Ban,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import {
  AdminPageHeader,
  ConfirmationDialog,
  InlineAlert,
  ErrorState,
} from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminCustomerById,
  updateAdminCustomer,
  type AdminCustomerDetail,
} from '@/features/admin/services/admin-customer-service';
import { toast } from '@/components/shared';

export default function AdminCustomerDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { hasPermission, isSuperAdmin } = useStaffAuth();

  const customerId = params.id as string;
  const canEdit = isSuperAdmin || hasPermission('CUSTOMER_EDIT');

  const [customer, setCustomer] = useState<AdminCustomerDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Status Dialog State
  const [targetStatus, setTargetStatus] = useState<'ACTIVE' | 'FLAGGED_RTO' | 'SUSPENDED' | null>(null);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadCustomer = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchAdminCustomerById(customerId);
      if (!data) {
        setError('Patron record not found in Supabase.');
      } else {
        setCustomer(data);
      }
    } catch (err: unknown) {
      console.error('[AdminCustomerDetail] Load error:', err);
      setError('Failed to retrieve customer dossier.');
    } finally {
      setIsLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    let isMounted = true;
    fetchAdminCustomerById(customerId)
      .then((data) => {
        if (!isMounted) return;
        if (!data) {
          setError('Patron record not found.');
        } else {
          setCustomer(data);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.error('[AdminCustomerDetail] Initial fetch error:', err);
        setError('Failed to load patron records.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [customerId]);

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

  if (error || !customer) {
    return (
      <ErrorState
        title="Customer Record Not Found"
        message={error || 'The requested customer profile does not exist or has been removed.'}
        onRetry={() => router.push('/admin/customers')}
      />
    );
  }

  const handleStatusChange = async () => {
    if (!targetStatus) return;
    setIsUpdatingStatus(true);
    setActionError(null);

    try {
      await updateAdminCustomer(customer.id, {
        accountStatus: targetStatus,
        notes: `Account status updated to ${targetStatus} by administrative staff.`,
      });

      toast.success('Patron Status Updated', {
        description: `${customer.displayName}'s status transitioned to ${targetStatus}.`,
      });

      await loadCustomer();
    } catch (err: unknown) {
      console.error('[AdminCustomerDetail] Status update error:', err);
      setActionError(err instanceof Error ? err.message : 'Failed to update account status.');
    } finally {
      setIsUpdatingStatus(false);
      setTargetStatus(null);
    }
  };

  const initials = customer.displayName
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() || 'AP';

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <AdminPageHeader
        title={customer.displayName}
        subtitle={`Patron Dossier • Member since ${new Date(customer.createdAt).toLocaleDateString('en-IN', {
          month: 'long',
          year: 'numeric',
        })}`}
        breadcrumbs={[
          { label: 'Customers', href: '/admin/customers' },
          { label: 'Client Directory', href: '/admin/customers' },
          { label: customer.displayName },
        ]}
        actions={
          <div className="flex items-center gap-2">
            <Link
              href="/admin/customers"
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[#E8E5DF] bg-white text-xs text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Client Directory</span>
            </Link>

            {canEdit && (
              <Link
                href={`/admin/customers/${customer.id}/edit`}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#141413] text-white text-xs uppercase tracking-wider font-medium hover:bg-[#9E8975] transition-colors"
              >
                <Edit2 className="h-3.5 w-3.5" />
                <span>Edit Profile</span>
              </Link>
            )}
          </div>
        }
      />

      {actionError && (
        <InlineAlert variant="error" title="Account Action Error">
          {actionError}
        </InlineAlert>
      )}

      {/* Information Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Profile Card */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#706E6B]">
              Patron Profile
            </span>
            <span
              className={`inline-flex items-center px-2 py-0.5 text-[10px] font-medium tracking-wider uppercase border ${
                customer.accountStatus === 'ACTIVE'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : customer.accountStatus === 'FLAGGED_RTO'
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-red-50 text-red-700 border-red-200'
              }`}
            >
              {customer.accountStatus.replace('_', ' ')}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-full bg-[#141413] text-white flex items-center justify-center font-serif text-base font-semibold shrink-0">
              {initials}
            </div>
            <div>
              <p className="font-semibold text-sm text-[#141413]">
                {customer.displayName}
              </p>
              <p className="text-xs text-[#706E6B] font-mono mt-0.5">
                ID: {customer.id.slice(0, 8)}...
              </p>
            </div>
          </div>

          <div className="space-y-2 text-xs pt-2 border-t border-[#E8E5DF]">
            <div className="flex items-center gap-2 text-[#141413]">
              <Mail className="h-3.5 w-3.5 text-[#9E8975]" />
              <span>{customer.email}</span>
            </div>

            <div className="flex items-center gap-2 text-[#141413]">
              <Phone className="h-3.5 w-3.5 text-[#9E8975]" />
              <span className="font-mono">{customer.phoneNumber || 'No phone registered'}</span>
            </div>

            <div className="flex items-center gap-2 text-[#706E6B]">
              <Calendar className="h-3.5 w-3.5 text-[#9E8975]" />
              <span>
                Registered{' '}
                {new Date(customer.createdAt).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                })}
              </span>
            </div>
          </div>

          {/* Quick Status Action Controls */}
          {canEdit && (
            <div className="pt-3 border-t border-[#E8E5DF] flex items-center gap-2">
              {customer.accountStatus !== 'ACTIVE' && (
                <button
                  type="button"
                  onClick={() => setTargetStatus('ACTIVE')}
                  className="px-2.5 py-1 text-[11px] bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100 transition-colors font-medium"
                >
                  Reinstate Active
                </button>
              )}

              {customer.accountStatus !== 'FLAGGED_RTO' && (
                <button
                  type="button"
                  onClick={() => setTargetStatus('FLAGGED_RTO')}
                  className="px-2.5 py-1 text-[11px] bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 transition-colors font-medium"
                >
                  Flag RTO Risk
                </button>
              )}

              {customer.accountStatus !== 'SUSPENDED' && (
                <button
                  type="button"
                  onClick={() => setTargetStatus('SUSPENDED')}
                  className="px-2.5 py-1 text-[11px] bg-red-50 text-red-700 border border-red-200 hover:bg-red-100 transition-colors font-medium"
                >
                  Suspend
                </button>
              )}
            </div>
          )}
        </div>

        {/* Lifetime Value Metrics */}
        <div className="bg-white border border-[#E8E5DF] p-6 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#706E6B]">
              Lifetime Patron Valuation
            </span>
            <TrendingUp className="h-4 w-4 text-[#9E8975]" />
          </div>

          <div className="space-y-3 text-xs">
            <div className="flex justify-between items-baseline">
              <span className="text-[#706E6B]">Total Lifetime Spend:</span>
              <span className="font-mono text-base font-bold text-[#141413]">
                ₹{customer.kpis.lifetimeSpend.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="flex justify-between text-[#706E6B]">
              <span>Completed Orders:</span>
              <span className="font-mono text-[#141413] font-semibold">
                {customer.kpis.totalOrders}
              </span>
            </div>

            <div className="flex justify-between text-[#706E6B]">
              <span>Average Order Value (AOV):</span>
              <span className="font-mono text-[#141413]">
                ₹{customer.kpis.averageOrderValue.toLocaleString('en-IN')}
              </span>
            </div>

            <div className="pt-2 border-t border-[#E8E5DF] flex justify-between text-[#706E6B]">
              <span>Successful Deliveries:</span>
              <span className="font-mono text-emerald-800 font-semibold">
                {customer.kpis.deliveredOrders}
              </span>
            </div>

            <div className="flex justify-between text-[#706E6B]">
              <span>Cancellations / RTOs:</span>
              <span className="font-mono text-amber-800">
                {customer.kpis.cancelledOrders} cancelled • {customer.kpis.rtoOrders} RTO
              </span>
            </div>
          </div>
        </div>

        {/* Risk Assessment & Concierge Notes */}
        <div className="bg-[#F4F1EA] border border-[#E8E5DF] p-6 space-y-3 text-xs">
          <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
            <span className="text-xs uppercase tracking-wider font-semibold text-[#141413]">
              Risk & Delivery Assessment
            </span>
            {customer.accountStatus === 'ACTIVE' ? (
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
            ) : (
              <AlertTriangle className="h-4 w-4 text-amber-700" />
            )}
          </div>

          {customer.accountStatus === 'FLAGGED_RTO' ? (
            <div className="p-3 bg-amber-50 border border-amber-200 text-amber-900 space-y-1">
              <p className="font-semibold text-xs">High Delivery Return Risk Flagged</p>
              <p className="text-[11px] leading-relaxed">
                This patron has a recorded history of courier return-to-origin (RTO) or failed delivery attempts. Staff verification is recommended before dispatching high-value orders.
              </p>
            </div>
          ) : customer.accountStatus === 'SUSPENDED' ? (
            <div className="p-3 bg-red-50 border border-red-200 text-red-900 space-y-1">
              <p className="font-semibold text-xs">Patron Account Suspended</p>
              <p className="text-[11px] leading-relaxed">
                Account has been placed on administrative hold. New checkout orders are blocked.
              </p>
            </div>
          ) : (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-900 space-y-1">
              <p className="font-semibold text-xs">Verified Active VIP Patron</p>
              <p className="text-[11px] leading-relaxed">
                Clean fulfillment record with zero delivery dispute flags. Eligible for expedited white-glove packaging.
              </p>
            </div>
          )}

          <p className="text-[10px] text-[#706E6B] pt-2">
            Address book holds {customer.addresses.length} saved delivery destinations.
          </p>
        </div>
      </div>

      {/* Saved Delivery Addresses */}
      <div className="bg-white border border-[#E8E5DF]">
        <div className="p-4 border-b border-[#E8E5DF] flex items-center justify-between">
          <h3 className="text-xs uppercase tracking-wider font-semibold text-[#141413]">
            Saved Delivery Destinations ({customer.addresses.length})
          </h3>
          <span className="text-xs text-[#706E6B]">
            Synchronized with customer Address Book
          </span>
        </div>

        {customer.addresses.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#706E6B]">
            No saved delivery addresses on file for this patron.
          </div>
        ) : (
          <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
            {customer.addresses.map((addr) => (
              <div
                key={addr.id}
                className={`p-4 border text-xs space-y-2 relative ${
                  addr.isDefault
                    ? 'border-[#141413] bg-[#FBFBF9]'
                    : 'border-[#E8E5DF] bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#141413]">{addr.name}</span>
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 bg-[#F4F1EA] text-[#141413] border border-[#E8E5DF]">
                      {addr.addressType}
                    </span>
                    {addr.isDefault && (
                      <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 bg-[#141413] text-white">
                        DEFAULT
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-[#706E6B] leading-relaxed">
                  <p>{addr.addressLine1}</p>
                  {addr.addressLine2 && <p>{addr.addressLine2}</p>}
                  {addr.landmark && <p>Landmark: {addr.landmark}</p>}
                  <p className="font-medium text-[#141413] mt-1">
                    {addr.city}, {addr.state} —{' '}
                    <span className="font-mono">{addr.pincode}</span>
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#141413]">
                    Phone: {addr.phone}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Customer Purchase Orders History */}
      <div className="bg-white border border-[#E8E5DF]">
        <div className="p-4 border-b border-[#E8E5DF] flex items-center justify-between">
          <div>
            <h3 className="text-xs uppercase tracking-wider font-semibold text-[#141413]">
              Patron Purchase History ({customer.orders.length})
            </h3>
            <p className="text-xs text-[#706E6B] mt-0.5">
              Complete order ledger and status transitions for this customer
            </p>
          </div>
        </div>

        {customer.orders.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#706E6B]">
            This customer has not placed any orders yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E8E5DF] bg-[#F4F1EA]/50 text-[#706E6B] uppercase tracking-wider text-[10px]">
                  <th className="py-2.5 px-4 font-semibold">Order Reference</th>
                  <th className="py-2.5 px-4 font-semibold">Placed Date</th>
                  <th className="py-2.5 px-4 font-semibold text-center">Items</th>
                  <th className="py-2.5 px-4 font-semibold">Fulfillment Status</th>
                  <th className="py-2.5 px-4 font-semibold">Payment Status</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Grand Total (INR)</th>
                  <th className="py-2.5 px-4 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E5DF]">
                {customer.orders.map((ord) => (
                  <tr key={ord.id} className="hover:bg-[#F4F1EA]/30 transition-colors">
                    <td className="py-3 px-4 font-mono font-semibold text-[#141413]">
                      <Link
                        href={`/admin/orders/${ord.id}`}
                        className="hover:text-[#9E8975] hover:underline"
                      >
                        {ord.orderNumber}
                      </Link>
                    </td>
                    <td className="py-3 px-4 text-[#706E6B]">
                      {new Date(ord.createdAt).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-[#141413]">
                      {ord.itemsCount}
                    </td>
                    <td className="py-3 px-4">
                      <span className="inline-block px-2 py-0.5 text-[10px] uppercase font-medium bg-[#F4F1EA] text-[#141413] border border-[#E8E5DF]">
                        {ord.orderStatus.replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-block px-2 py-0.5 text-[10px] uppercase font-medium border ${
                          ord.paymentStatus === 'PAID'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-zinc-100 text-zinc-600 border-zinc-200'
                        }`}
                      >
                        {ord.paymentStatus}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-right text-[#141413]">
                      ₹{ord.estimatedTotal.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/admin/orders/${ord.id}`}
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

      {/* Confirmation Dialog for Status Change */}
      <ConfirmationDialog
        isOpen={Boolean(targetStatus)}
        title={`Update Patron Status: ${targetStatus}`}
        message={`Are you sure you want to transition ${customer.displayName}'s account to ${targetStatus}? This will impact their fulfillment flags and ordering permissions.`}
        entityName={customer.displayName}
        confirmLabel="Apply Status Change"
        isDestructive={targetStatus === 'SUSPENDED' || targetStatus === 'FLAGGED_RTO'}
        isLoading={isUpdatingStatus}
        onConfirm={handleStatusChange}
        onClose={() => setTargetStatus(null)}
      />
    </div>
  );
}
