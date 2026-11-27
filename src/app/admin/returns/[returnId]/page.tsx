'use client';

// ==============================================================================
// ENTERPRISE OWN-BRAND FASHION E-COMMERCE PLATFORM (Elavin Fashion Hub)
// Admin Return & QC Inspection Dossier (/admin/returns/[returnId])
// Dedicated full-page route conforming to modal restriction policy.
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useParams, useRouter } from 'next/navigation';
import {
  RotateCcw,
  ArrowLeft,
  CheckCircle2,
  Clock,
  XCircle,
  ShieldCheck,
  Truck,
  ExternalLink,
  Save,
  Camera,
  MapPin,
  User,
  ShoppingBag,
  FileText,
  AlertCircle,
  HelpCircle,
  Shirt,
  Video,
} from 'lucide-react';
import {
  AdminPageHeader,
  StatusBadge,
  ConfirmationDialog,
  InlineAlert,
  ErrorState,
} from '@/components/admin';
import { PermissionGuard } from '@/features/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminReturnById,
  updateAdminReturnStatus,
  type AdminReturnDetail,
  type OrderRequestStatus,
} from '@/features/admin/services/admin-return-service';
import { processAdminRazorpayRefundAction } from '@/features/admin/actions/refund-actions';
import { Button, Input, Textarea, Select, toast } from '@/components/shared';

const formatINR = (amt: number) => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amt);
};

const formatDateTime = (dateStr?: string) => {
  if (!dateStr) return '—';
  try {
    const d = new Date(dateStr);
    return d.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  } catch {
    return dateStr;
  }
};

export default function AdminReturnDetailPage() {
  const params = useParams();
  const router = useRouter();
  const returnId = params.returnId as string;

  const { hasPermission, isSuperAdmin, staffUser } = useStaffAuth();
  const canReview = isSuperAdmin || hasPermission('RETURN_REVIEW') || hasPermission('RETURN_APPROVE');

  const [returnDetail, setReturnDetail] = useState<AdminReturnDetail | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Form State
  const [targetStatus, setTargetStatus] = useState<OrderRequestStatus>('UNDER_REVIEW');
  const [refundAmount, setRefundAmount] = useState<string>('');
  const [adminNotes, setAdminNotes] = useState<string>('');
  const [restockInventory, setRestockInventory] = useState<boolean>(true);

  // Confirmation Modal
  const [showConfirmDialog, setShowConfirmDialog] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const loadDetail = useCallback(async (isBackground = false) => {
    if (isBackground) setIsRefreshing(true);
    else setIsLoading(true);
    setError(null);

    try {
      const data = await fetchAdminReturnById(returnId);
      if (!data) {
        setError('Return request record not found.');
      } else {
        setReturnDetail(data);
        setTargetStatus(data.status);
        setRefundAmount(String(data.refundAmount > 0 ? data.refundAmount : data.orderTotal));
        setAdminNotes(data.adminNotes || '');
      }
    } catch (err: unknown) {
      console.error('[AdminReturnDetail] Load error:', err);
      setError('Failed to load return dossier from Supabase.');
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, [returnId]);

  useEffect(() => {
    let isMounted = true;
    fetchAdminReturnById(returnId)
      .then((data) => {
        if (!isMounted) return;
        if (!data) {
          setError('Return request record not found.');
        } else {
          setReturnDetail(data);
          setTargetStatus(data.status);
          setRefundAmount(String(data.refundAmount > 0 ? data.refundAmount : data.orderTotal));
          setAdminNotes(data.adminNotes || '');
        }
        setIsLoading(false);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        console.error('[AdminReturnDetail] Load error:', err);
        setError('Failed to load return dossier from Supabase.');
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [returnId]);

  const handleInitiateConfirm = () => {
    if (!returnDetail) return;
    const numAmt = Number(refundAmount);
    if (isNaN(numAmt) || numAmt < 0) {
      toast.error('Invalid Refund Amount', { description: 'Please enter a non-negative amount.' });
      return;
    }
    if (numAmt > returnDetail.orderTotal) {
      toast.error('Amount Exceeds Total', {
        description: `Refund cannot exceed original order total of ${formatINR(returnDetail.orderTotal)}.`,
      });
      return;
    }
    setShowConfirmDialog(true);
  };

  const handleExecuteStatusUpdate = async () => {
    if (!returnDetail) return;
    setIsSubmitting(true);

    try {
      const numAmt = Number(refundAmount);
      await updateAdminReturnStatus(
        returnDetail.id,
        {
          status: targetStatus,
          refundAmount: numAmt,
          adminNotes: adminNotes.trim() || undefined,
          inspectionOutcome: targetStatus === 'INSPECTED' ? 'PASSED' : undefined,
          restockInventory: targetStatus === 'COMPLETED' ? restockInventory : false,
        },
        staffUser?.email
      );

      if (
        targetStatus === 'COMPLETED' &&
        returnDetail.requestType === 'RETURN' &&
        returnDetail.paymentStatus === 'PAID' &&
        numAmt > 0
      ) {
        const refundRes = await processAdminRazorpayRefundAction({
          orderId: returnDetail.orderId,
          amount: numAmt,
          notes: adminNotes.trim() || undefined,
          requestId: returnDetail.id,
        });

        if (refundRes.success) {
          toast.success(
            refundRes.refundStatus === 'COMPLETED'
              ? 'Return Settled & Refund Confirmed'
              : 'Refund Queued at Razorpay',
            { description: refundRes.message }
          );
        } else {
          toast.error('QC Saved — Gateway Refund Failed', {
            description: refundRes.message,
          });
        }
      } else {
        toast.success('QC Inspection Submitted', {
          description: `Return ${returnDetail.id.slice(0, 8).toUpperCase()} is now ${targetStatus.replace(/_/g, ' ')}.`,
        });
      }

      setShowConfirmDialog(false);
      await loadDetail(true);
    } catch (err: unknown) {
      console.error('[AdminReturnDetail] Submit error:', err);
      toast.error('Update Failed', {
        description: err instanceof Error ? err.message : 'Unknown database error',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="p-8 text-center space-y-3">
        <RotateCcw className="h-8 w-8 text-[#9E8975] animate-spin mx-auto" />
        <p className="text-xs text-[#706E6B]">Loading return inspection dossier...</p>
      </div>
    );
  }

  if (error || !returnDetail) {
    return (
      <div className="space-y-4">
        <AdminPageHeader
          title="Return Dossier Not Found"
          subtitle="The requested return record could not be loaded."
          breadcrumbs={[
            { label: 'Operations Cockpit', href: '/admin' },
            { label: 'Returns', href: '/admin/returns' },
            { label: 'Not Found' },
          ]}
        />
        <ErrorState
          title="Return Record Unavailable"
          message={error || 'Record does not exist'}
          onRetry={() => loadDetail()}
        />
      </div>
    );
  }

  const addr = returnDetail.deliveryAddress as any;

  return (
    <PermissionGuard permission="RETURN_VIEW">
      <div className="space-y-6">
        {/* Header */}
        <AdminPageHeader
          title={`Return Inspection &middot; RET-${returnDetail.id.slice(0, 8).toUpperCase()}`}
          subtitle={`Sales Order: ${returnDetail.orderNumber} &middot; Requested: ${formatDateTime(returnDetail.createdAt)}`}
          breadcrumbs={[
            { label: 'Operations Cockpit', href: '/admin' },
            { label: 'Returns & Exchanges', href: '/admin/returns' },
            { label: `RET-${returnDetail.id.slice(0, 8).toUpperCase()}` },
          ]}
          actions={
            <div className="flex items-center gap-2">
              <Link
                href="/admin/returns"
                className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] text-[#141413] bg-white hover:bg-[#F4F1EA] text-xs font-medium rounded-xs transition-colors"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#9E8975]" />
                <span>All Returns</span>
              </Link>
              <Link
                href={`/admin/orders/${returnDetail.orderId}`}
                className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] text-[#141413] bg-white hover:bg-[#F4F1EA] text-xs font-medium rounded-xs transition-colors"
              >
                <ShoppingBag className="h-3.5 w-3.5 text-[#9E8975]" />
                <span>View Sales Order</span>
              </Link>
            </div>
          }
        />

        {/* Top Status & Milestone Pill */}
        <div className="p-4 bg-white rounded-xs border border-[#E8E5DF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-3">
              <StatusBadge status={returnDetail.status} size="md" />
              <span className="text-xs text-[#706E6B]">
                Last updated: {formatDateTime(returnDetail.updatedAt)}
              </span>
              {returnDetail.receivedAt && (
                <span className="text-[11px] text-[#706E6B]">
                  • Received: {formatDateTime(returnDetail.receivedAt)}
                </span>
              )}
              {returnDetail.inspectedAt && (
                <span className="text-[11px] text-[#706E6B]">
                  • Inspected: {formatDateTime(returnDetail.inspectedAt)}
                  {returnDetail.inspectionOutcome ? ` (${returnDetail.inspectionOutcome})` : ''}
                </span>
              )}
            </div>
            {returnDetail.razorpayRefundId && (
              <p className="text-[11px] font-mono text-emerald-800">
                Razorpay Refund ID: {returnDetail.razorpayRefundId}
              </p>
            )}
            {returnDetail.refundError && (
              <p className="text-[11px] text-[#991B1B] font-medium">
                Gateway Refund Notice: {returnDetail.refundError}
              </p>
            )}
          </div>

          <div className="flex items-center gap-4 text-xs font-sans">
            <div>
              <span className="text-[#706E6B]">Claim Amount: </span>
              <span className="font-bold text-[#141413]">
                {formatINR(returnDetail.refundAmount > 0 ? returnDetail.refundAmount : returnDetail.orderTotal)}
              </span>
            </div>
            <div>
              <span className="text-[#706E6B]">Order Total: </span>
              <span className="font-bold text-[#141413]">
                {formatINR(returnDetail.orderTotal)}
              </span>
            </div>
          </div>
        </div>

        {/* 2-Column Responsive Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Column (2 spans on desktop) */}
          <div className="lg:col-span-2 space-y-6">
            {/* Card 1: Claimed Return Garments */}
            <div className="bg-white rounded-xs border border-[#E8E5DF] overflow-hidden">
              <div className="p-4 bg-[#FBFBF9] border-b border-[#E8E5DF] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shirt className="h-4 w-4 text-[#9E8975]" />
                  <h3 className="font-serif text-sm font-semibold text-[#141413]">
                    Returned Garments Inspection ({returnDetail.items.length})
                  </h3>
                </div>
              </div>

              <div className="divide-y divide-[#E8E5DF]">
                {returnDetail.items.map((item, idx) => (
                  <div key={idx} className="p-4 flex items-center gap-4">
                    <div className="h-16 w-12 relative bg-[#F4F1EA] rounded-xs overflow-hidden border border-[#E8E5DF] shrink-0">
                      {item.image ? (
                        <Image
                          src={item.image}
                          alt={item.name}
                          fill
                          className="object-cover"
                          sizes="48px"
                        />
                      ) : (
                        <Shirt className="h-6 w-6 text-[#9E8975] absolute inset-0 m-auto" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 space-y-1">
                      <span className="font-serif text-sm font-semibold text-[#141413] block truncate">
                        {item.name}
                      </span>
                      <div className="flex items-center gap-2 text-xs text-[#706E6B] font-mono">
                        <span>SKU: {item.sku}</span>
                        <span>&middot;</span>
                        <span className="font-bold text-[#141413]">Size: {item.selectedSize}</span>
                        <span>&middot;</span>
                        <span>Qty: {item.quantity}</span>
                      </div>
                    </div>

                    <div className="text-right font-sans">
                      <span className="text-sm font-bold text-[#141413] block">
                        {formatINR(item.price * item.quantity)}
                      </span>
                      <span className="text-[10px] text-[#706E6B]">
                        {formatINR(item.price)} each
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Card 2: Customer Proof Evidence & Photos */}
            <div className="bg-white p-6 rounded-xs border border-[#E8E5DF] space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
                <Camera className="h-4 w-4 text-[#9E8975]" />
                <h3 className="font-serif text-sm font-semibold text-[#141413]">
                  Patron Evidence &amp; Dispute Context
                </h3>
              </div>

              <div className="space-y-3">
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#706E6B] tracking-wider block">
                    Customer Stated Reason
                  </span>
                  <p className="text-xs text-[#141413] font-medium mt-0.5 bg-[#F4F1EA] p-3 rounded-xs border border-[#E8E5DF]">
                    &quot;{returnDetail.reason}&quot;
                  </p>
                </div>

                {returnDetail.customerNotes && (
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#706E6B] tracking-wider block">
                      Additional Customer Remarks
                    </span>
                    <p className="text-xs text-[#141413] mt-0.5 bg-[#FBFBF9] p-3 rounded-xs border border-[#E8E5DF]">
                      {returnDetail.customerNotes}
                    </p>
                  </div>
                )}

                {/* Mandatory Unboxing Video Proof */}
                <div className="p-3.5 border border-[#E8E5DF] bg-[#FBFBF9] space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] uppercase font-bold text-[#141413] tracking-wider flex items-center gap-1.5">
                      <Video className="h-3.5 w-3.5 text-[#9E8975]" />
                      Unboxing Video Proof (Mandatory Policy)
                    </span>
                    <span
                      className={`text-[10px] px-2 py-0.5 uppercase tracking-wider font-semibold ${
                        returnDetail.unboxingVideoUrl
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {returnDetail.unboxingVideoUrl
                        ? returnDetail.videoVerificationStatus || 'SUBMITTED'
                        : 'MISSING'}
                    </span>
                  </div>
                  {returnDetail.unboxingVideoUrl ? (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-mono text-[#55534E] break-all">
                        Storage Path: {returnDetail.unboxingVideoUrl}
                      </p>
                      {returnDetail.unboxingVideoUrl.startsWith('http') && (
                        <video
                          controls
                          src={returnDetail.unboxingVideoUrl}
                          className="w-full max-h-64 border border-[#E8E5DF] bg-black"
                        />
                      )}
                    </div>
                  ) : (
                    <p className="text-xs text-rose-700">
                      No unboxing video proof attached. Per policy, requests without valid unboxing video proof are ineligible.
                    </p>
                  )}
                </div>

                {/* Uploaded Photos Gallery */}
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#706E6B] tracking-wider block mb-2">
                    Evidence Photographs ({returnDetail.photos.length})
                  </span>

                  {returnDetail.photos.length === 0 ? (
                    <p className="text-xs text-[#706E6B] italic">No evidence photos attached by customer.</p>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {returnDetail.photos.map((photo, i) => (
                        <a
                          key={i}
                          href={photo}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="relative aspect-square rounded-xs overflow-hidden border border-[#E8E5DF] bg-[#F4F1EA] group block"
                        >
                          <Image
                            src={photo}
                            alt={`Evidence proof ${i + 1}`}
                            fill
                            className="object-cover group-hover:scale-105 transition-transform"
                            sizes="160px"
                          />
                          <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity text-white text-[10px] font-medium">
                            Enlarge
                          </div>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Card 3: Milestone Timeline */}
            <div className="bg-white p-6 rounded-xs border border-[#E8E5DF] space-y-4">
              <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
                <Clock className="h-4 w-4 text-[#9E8975]" />
                <h3 className="font-serif text-sm font-semibold text-[#141413]">
                  Order &amp; Dispute Progress Timeline
                </h3>
              </div>

              {returnDetail.statusHistory.length === 0 ? (
                <p className="text-xs text-[#706E6B]">No status entries recorded yet.</p>
              ) : (
                <div className="space-y-4 pl-2 border-l-2 border-[#E8E5DF]">
                  {returnDetail.statusHistory.map((h) => (
                    <div key={h.id} className="relative pl-4 space-y-0.5">
                      <div className="absolute -left-[21px] top-1 h-2.5 w-2.5 rounded-full bg-[#9E8975] ring-4 ring-white" />
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#141413]">{h.title}</span>
                        <span className="text-[10px] text-[#706E6B]">
                          {formatDateTime(h.createdAt)}
                        </span>
                      </div>
                      {h.description && (
                        <p className="text-[11px] text-[#706E6B]">{h.description}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Sidebar Action Column (1 span) */}
          <div className="space-y-6">
            {/* Patron Coordinates Card */}
            <div className="bg-white p-5 rounded-xs border border-[#E8E5DF] space-y-3">
              <div className="flex items-center gap-2 pb-2 border-b border-[#E8E5DF]">
                <User className="h-4 w-4 text-[#9E8975]" />
                <h3 className="font-serif text-sm font-semibold text-[#141413]">
                  Patron Client
                </h3>
              </div>

              <div className="text-xs space-y-1">
                <div className="font-bold text-[#141413]">{returnDetail.customerName}</div>
                <div className="text-[#706E6B] font-mono">{returnDetail.customerPhone}</div>
                <div className="text-[#706E6B] font-mono">{returnDetail.customerEmail}</div>
              </div>

              {addr && (
                <div className="pt-2 border-t border-[#E8E5DF] text-xs text-[#706E6B] space-y-0.5">
                  <span className="font-bold text-[#141413] block">Pickup / Original Delivery:</span>
                  <div>{addr.addressLine1}</div>
                  {addr.addressLine2 && <div>{addr.addressLine2}</div>}
                  <div>
                    {addr.city}, {addr.state} - {addr.pincode}
                  </div>
                </div>
              )}
            </div>

            {/* Interactive QC Review & Action Panel */}
            <div className="bg-white p-5 rounded-xs border-2 border-[#141413] space-y-4 shadow-sm">
              <div className="flex items-center gap-2 pb-2 border-b border-[#E8E5DF]">
                <ShieldCheck className="h-4 w-4 text-[#9E8975]" />
                <h3 className="font-serif text-sm font-semibold text-[#141413]">
                  QC Inspection &amp; Decision
                </h3>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                    Return Decision Status *
                  </label>
                  <Select
                    value={targetStatus}
                    onChange={(e) => setTargetStatus(e.target.value as OrderRequestStatus)}
                  >
                    <option value="PENDING">Pending Review</option>
                    <option value="UNDER_REVIEW">Under Review (Initial review)</option>
                    <option value="APPROVED">Approved (Authorized for pickup)</option>
                    <option value="RECEIVED">Product Received at Warehouse</option>
                    <option value="INSPECTED">QC Inspected (Quality Verified)</option>
                    <option value="PROCESSING">Processing Resolution / Payout</option>
                    <option value="COMPLETED">Completed (Restock &amp; Trigger Razorpay Refund)</option>
                    <option value="REJECTED">Declined / Ineligible Policy</option>
                  </Select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                    Authorized Refund Amount (₹ INR)
                  </label>
                  <Input
                    type="number"
                    value={refundAmount}
                    onChange={(e) => setRefundAmount(e.target.value)}
                    min={0}
                    max={returnDetail.orderTotal}
                  />
                  <span className="text-[10px] text-[#706E6B] mt-1 block">
                    Max allowable: {formatINR(returnDetail.orderTotal)}
                  </span>
                </div>

                {targetStatus === 'COMPLETED' && (
                  <div className="p-3 bg-[#F4F1EA] rounded border border-[#E8E5DF]">
                    <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-[#141413]">
                      <input
                        type="checkbox"
                        checked={restockInventory}
                        onChange={(e) => setRestockInventory(e.target.checked)}
                        className="rounded border-[#E8E5DF] text-[#141413] focus:ring-0"
                      />
                      <span>Atomically restock QC-passed items into Inventory Vault</span>
                    </label>
                    <p className="text-[10px] text-[#706E6B] mt-1 ml-5">
                      Executes complete_return_with_restock() RPC, updating inventory and creating RETURN_RESTOCK movement.
                    </p>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#141413] uppercase tracking-wider mb-1.5">
                    QC Inspection Notes &amp; Audit Log
                  </label>
                  <Textarea
                    rows={4}
                    value={adminNotes}
                    onChange={(e) => setAdminNotes(e.target.value)}
                    placeholder="Document garment tag inspection, fabric integrity, reason for decision, or courier tracking updates..."
                  />
                </div>

                {canReview ? (
                  <Button
                    variant="primary"
                    size="md"
                    onClick={handleInitiateConfirm}
                    disabled={isSubmitting}
                    className="w-full gap-2 mt-2"
                  >
                    <Save className="h-4 w-4" />
                    <span>Submit QC Assessment</span>
                  </Button>
                ) : (
                  <p className="text-xs text-rose-600 font-medium">
                    You do not possess the `RETURN_REVIEW` permission to modify this dispute.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Confirmation Dialog */}
        <ConfirmationDialog
          isOpen={showConfirmDialog}
          title={`Confirm QC Decision: ${targetStatus}`}
          message={`Are you sure you wish to mark return RET-${returnDetail.id.slice(0, 8).toUpperCase()} as "${targetStatus}" with a refund amount of ₹${refundAmount}? This will record an immutable security audit entry.`}
          entityName={`RET-${returnDetail.id.slice(0, 8).toUpperCase()}`}
          confirmLabel="Execute QC Decision"
          isDestructive={targetStatus === 'REJECTED'}
          isLoading={isSubmitting}
          onConfirm={handleExecuteStatusUpdate}
          onClose={() => setShowConfirmDialog(false)}
        />
      </div>
    </PermissionGuard>
  );
}
