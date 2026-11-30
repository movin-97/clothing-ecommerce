'use client';

import React, { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Video,
  Scissors,
  Ban,
  RefreshCw,
  Truck,
  ShieldAlert,
} from 'lucide-react';
import { Button, Input, Modal, Textarea, toast } from '@/components/shared';
import { StatusBadge } from '@/components/admin';
import {
  recordDefectReturnVideoAction,
  reviewDefectReturnAction,
  reviewCancellationRequestAction,
  type AdminOrderDetail,
  type AdminOrderRequestItem,
} from '@/features/admin/services/admin-order-service';
import {
  approveAdminExchangeWithReservation,
  dispatchExchangeReplacementAdmin,
  updateAdminReturnStatus,
} from '@/features/admin/services/admin-return-service';
import { executeRazorpayRefund } from '@/features/admin/services/admin-finance-service';

interface AdminOrderRequestsTabProps {
  order: AdminOrderDetail;
  canManageOrders: boolean;
  canManageExchanges: boolean;
  canRefund: boolean;
  onRefresh: () => Promise<void>;
}

type SegmentFilter = 'ALL' | 'CANCELLATION' | 'RETURN' | 'EXCHANGE';

export const AdminOrderRequestsTab: React.FC<AdminOrderRequestsTabProps> = ({
  order,
  canManageOrders,
  canManageExchanges,
  canRefund,
  onRefresh,
}) => {
  const [segment, setSegment] = useState<SegmentFilter>('ALL');
  const [noteByRequest, setNoteByRequest] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  // Replacement dispatch inputs per exchange request
  const [courierByRequest, setCourierByRequest] = useState<Record<string, string>>({});
  const [awbByRequest, setAwbByRequest] = useState<Record<string, string>>({});

  // Refund confirmation dialog state
  const [refundTarget, setRefundTarget] = useState<AdminOrderRequestItem | null>(null);
  const [refundAmountInput, setRefundAmountInput] = useState<string>('');
  const [refundNotesInput, setRefundNotesInput] = useState<string>('');
  const [isRefunding, setIsRefunding] = useState(false);

  const requests = order.orderRequests || [];
  const filtered =
    segment === 'ALL' ? requests : requests.filter((r) => r.requestType === segment);

  const counts = {
    ALL: requests.length,
    CANCELLATION: requests.filter((r) => r.requestType === 'CANCELLATION').length,
    RETURN: requests.filter((r) => r.requestType === 'RETURN').length,
    EXCHANGE: requests.filter((r) => r.requestType === 'EXCHANGE').length,
  };

  const formatINR = (val: number) =>
    new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      maximumFractionDigits: 0,
    }).format(val);

  const alreadyCommitted = (order.refundTransactions || [])
    .filter((tx) => tx.status === 'PROCESSING' || tx.status === 'SUCCESSFUL')
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
  const remainingRefundable = Math.max(0, Number((order.estimatedTotal - alreadyCommitted).toFixed(2)));

  const isPreDispatch = [
    'ORDER_PLACED',
    'CONFIRMED',
    'PROCESSING',
    'ALLOCATED',
    'PACKED',
  ].includes(order.orderStatus);

  const runAction = async (id: string, fn: () => Promise<unknown>, successTitle: string) => {
    setBusyId(id);
    try {
      await fn();
      toast.success(successTitle);
      await onRefresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  };

  const openRefundModal = (req: AdminOrderRequestItem) => {
    const defaultAmt = Math.min(
      remainingRefundable,
      req.refundAmount > 0 ? req.refundAmount : remainingRefundable
    );
    setRefundAmountInput(String(defaultAmt));
    setRefundNotesInput(`Authorized refund for ${req.requestNumber} (${req.requestType})`);
    setRefundTarget(req);
  };

  const handleConfirmRefund = async () => {
    if (!refundTarget) return;
    const amt = Number(refundAmountInput);
    if (!Number.isFinite(amt) || amt <= 0 || amt > remainingRefundable) {
      toast.error(`Refund amount must be between ₹1 and ₹${remainingRefundable}.`);
      return;
    }

    setIsRefunding(true);
    try {
      const res = await executeRazorpayRefund(order.id, amt, refundNotesInput, {
        requestId: refundTarget.id,
        idempotencyKey: `req-${refundTarget.id}-${Math.round(amt * 100)}`,
      });
      toast.success(res.message);
      setRefundTarget(null);
      await onRefresh();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Refund execution failed.');
    } finally {
      setIsRefunding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Segmented Filter */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#E8E5DF] pb-4">
        {(
          [
            { key: 'ALL', label: 'All Requests' },
            { key: 'CANCELLATION', label: 'Cancellation Requests' },
            { key: 'RETURN', label: 'Defect Return Requests' },
            { key: 'EXCHANGE', label: 'Size Exchange Requests' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setSegment(tab.key)}
            className={`px-3.5 py-2 text-xs font-medium uppercase tracking-wider border transition-colors cursor-pointer ${
              segment === tab.key
                ? 'bg-[#141413] text-white border-[#141413]'
                : 'bg-white text-[#706E6B] border-[#E8E5DF] hover:text-[#141413]'
            }`}
          >
            {tab.label} ({counts[tab.key]})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E8E5DF] p-8 text-center text-xs text-[#706E6B]">
          No requests in this category for order {order.orderNumber}.
        </div>
      ) : (
        <div className="space-y-5">
          {filtered.map((req) => {
            const firstItem = req.items[0];
            const isBusy = busyId === req.id;
            const noteValue = noteByRequest[req.id] ?? '';

            return (
              <div
                key={req.id}
                className="bg-white border border-[#E8E5DF] p-6 shadow-xs space-y-5"
              >
                {/* Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E8E5DF] pb-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-[#141413]">
                        {req.requestNumber}
                      </span>
                      <span className="text-[10px] font-medium uppercase tracking-wider px-2 py-0.5 bg-[#F4F1EA] border border-[#E8E5DF] text-[#9E8975]">
                        {req.requestType === 'RETURN'
                          ? 'Defect Return'
                          : req.requestType === 'EXCHANGE'
                            ? 'Size Exchange'
                            : 'Cancellation'}
                      </span>
                      <StatusBadge status={req.status} type="return" />
                      {req.previousStatus && (
                        <span className="text-[11px] text-[#706E6B]">
                          (Previous: {req.previousStatus})
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#706E6B]">
                      Order <strong className="text-[#141413]">{order.orderNumber}</strong> ·
                      Customer: <strong className="text-[#141413]">{order.deliveryAddress.name}</strong> ·
                      Requested {new Date(req.createdAt).toLocaleString('en-IN')}
                    </p>
                  </div>

                  {req.razorpayRefundId && (
                    <div className="text-right text-xs">
                      <span className="text-[#706E6B] block">Razorpay Refund</span>
                      <code className="font-mono text-[#141413]">{req.razorpayRefundId}</code>
                    </div>
                  )}
                </div>

                {/* Product & Reason */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="bg-[#FBFBF9] border border-[#E8E5DF] p-3.5 space-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9E8975]">
                      Product &amp; Item Reference
                    </p>
                    {firstItem ? (
                      <>
                        <p className="font-medium text-[#141413]">{firstItem.name}</p>
                        <p className="text-[#706E6B]">
                          SKU: <span className="font-mono">{firstItem.sku}</span> · Size:{' '}
                          {firstItem.selectedSize} · Color: {firstItem.selectedColor || 'Standard'}
                        </p>
                        {req.requestedExchangeSize && (
                          <p className="text-[#047857] font-medium">
                            Requested Replacement Size: {req.requestedExchangeSize}
                          </p>
                        )}
                      </>
                    ) : (
                      <p className="text-[#706E6B]">Entire Order ({order.items.length} items)</p>
                    )}
                  </div>

                  <div className="bg-[#FBFBF9] border border-[#E8E5DF] p-3.5 space-y-1">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9E8975]">
                      Customer Reason &amp; Evidence
                    </p>
                    <p className="text-[#141413]">{req.reason}</p>
                    {req.requestType === 'RETURN' && (
                      <p className="text-[11px] text-[#706E6B] pt-1">
                        Unboxing Video Confirmation:{' '}
                        <strong>{req.hasUnboxingVideoConfirmed ? 'Confirmed by Customer' : 'No'}</strong>{' '}
                        · Verification Status:{' '}
                        <strong className="text-[#141413]">{req.videoVerificationStatus}</strong>
                      </p>
                    )}
                    {req.adminVideoNotes && (
                      <p className="text-[11px] text-[#52504D]">
                        Video Note: {req.adminVideoNotes}
                      </p>
                    )}
                    {req.adminNotes && (
                      <p className="text-[11px] text-[#52504D]">Admin Comment: {req.adminNotes}</p>
                    )}
                  </div>
                </div>

                {/* Admin Review Note Input */}
                <div className="space-y-3">
                  <Textarea
                    label="Admin Review Comment / Evidence Note"
                    value={noteValue}
                    onChange={(e) =>
                      setNoteByRequest((prev) => ({ ...prev, [req.id]: e.target.value }))
                    }
                    placeholder="Record manual inspection observations, WhatsApp video verification notes, or decision rationale..."
                    rows={2}
                    disabled={isBusy}
                  />

                  {/* Request-Type Specific Actions */}
                  <div className="flex flex-wrap items-center gap-2.5">
                    {/* A. CANCELLATION ACTIONS */}
                    {req.requestType === 'CANCELLATION' && canManageOrders && (
                      <>
                        {['PENDING', 'SUBMITTED', 'UNDER_REVIEW'].includes(req.status) && (
                          <>
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={isBusy || !isPreDispatch}
                              isLoading={isBusy}
                              onClick={() =>
                                runAction(
                                  req.id,
                                  () =>
                                    reviewCancellationRequestAction({
                                      requestId: req.id,
                                      orderId: order.id,
                                      decision: 'APPROVE',
                                      note: noteValue,
                                    }),
                                  'Cancellation approved and inventory restored.'
                                )
                              }
                              leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                            >
                              Approve Cancellation
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={isBusy}
                              onClick={() =>
                                runAction(
                                  req.id,
                                  () =>
                                    reviewCancellationRequestAction({
                                      requestId: req.id,
                                      orderId: order.id,
                                      decision: 'REJECT',
                                      note: noteValue,
                                    }),
                                  'Cancellation request rejected.'
                                )
                              }
                              leftIcon={<XCircle className="h-3.5 w-3.5" />}
                            >
                              Reject Cancellation
                            </Button>
                            {!isPreDispatch && (
                              <span className="text-[11px] text-[#B91C1C]">
                                Blocked: order already dispatched ({order.orderStatus}).
                              </span>
                            )}
                          </>
                        )}
                        {['APPROVED', 'REFUND_FAILED'].includes(req.status) &&
                          canRefund &&
                          order.paymentStatus === 'PAID' &&
                          remainingRefundable > 0 && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => openRefundModal(req)}
                              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                            >
                              {req.status === 'REFUND_FAILED' ? 'Retry Refund' : 'Initiate Refund'}
                            </Button>
                          )}
                      </>
                    )}

                    {/* B. DEFECT RETURN ACTIONS */}
                    {req.requestType === 'RETURN' && canManageOrders && (
                      <>
                        {['AWAITING_VIDEO', 'SUBMITTED', 'PENDING'].includes(req.status) && (
                          <Button
                            variant="secondary"
                            size="sm"
                            disabled={isBusy}
                            isLoading={isBusy}
                            onClick={() =>
                              runAction(
                                req.id,
                                () =>
                                  recordDefectReturnVideoAction({
                                    requestId: req.id,
                                    orderId: order.id,
                                    action: 'VIDEO_RECEIVED',
                                    note: noteValue || 'Unboxing video received on WhatsApp.',
                                  }),
                                'Recorded unboxing video received via WhatsApp.'
                              )
                            }
                            leftIcon={<Video className="h-3.5 w-3.5" />}
                          >
                            Mark Video Received
                          </Button>
                        )}

                        {['AWAITING_VIDEO', 'VIDEO_RECEIVED', 'SUBMITTED', 'PENDING'].includes(
                          req.status
                        ) &&
                          req.videoVerificationStatus !== 'VERIFIED' && (
                            <>
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={isBusy}
                                onClick={() =>
                                  runAction(
                                    req.id,
                                    () =>
                                      recordDefectReturnVideoAction({
                                        requestId: req.id,
                                        orderId: order.id,
                                        action: 'VERIFY_VIDEO',
                                        note: noteValue || 'Unboxing video verified manually.',
                                      }),
                                    'Unboxing video proof marked as VERIFIED.'
                                  )
                                }
                                leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
                              >
                                Verify Video Proof
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={isBusy}
                                onClick={() =>
                                  runAction(
                                    req.id,
                                    () =>
                                      recordDefectReturnVideoAction({
                                        requestId: req.id,
                                        orderId: order.id,
                                        action: 'REJECT_VIDEO',
                                        note: noteValue || 'Unboxing video proof rejected.',
                                      }),
                                    'Video proof rejected and return closed.'
                                  )
                                }
                                leftIcon={<XCircle className="h-3.5 w-3.5" />}
                              >
                                Reject Video
                              </Button>
                            </>
                          )}

                        {req.status === 'UNDER_REVIEW' &&
                          req.videoVerificationStatus === 'VERIFIED' && (
                            <>
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={isBusy}
                                onClick={() =>
                                  runAction(
                                    req.id,
                                    () =>
                                      reviewDefectReturnAction({
                                        requestId: req.id,
                                        orderId: order.id,
                                        decision: 'APPROVE',
                                        note: noteValue,
                                      }),
                                    'Defect return approved. You may now initiate refund.'
                                  )
                                }
                                leftIcon={<ShieldAlert className="h-3.5 w-3.5" />}
                              >
                                Approve Defect Return
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={isBusy}
                                onClick={() =>
                                  runAction(
                                    req.id,
                                    () =>
                                      reviewDefectReturnAction({
                                        requestId: req.id,
                                        orderId: order.id,
                                        decision: 'REJECT',
                                        note: noteValue,
                                      }),
                                    'Defect return rejected.'
                                  )
                                }
                                leftIcon={<Ban className="h-3.5 w-3.5" />}
                              >
                                Reject Return
                              </Button>
                            </>
                          )}

                        {['APPROVED', 'REFUND_FAILED'].includes(req.status) &&
                          canRefund &&
                          order.paymentStatus === 'PAID' &&
                          remainingRefundable > 0 && (
                            <Button
                              variant="primary"
                              size="sm"
                              onClick={() => openRefundModal(req)}
                              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                            >
                              {req.status === 'REFUND_FAILED'
                                ? 'Retry Razorpay Refund'
                                : 'Initiate Razorpay Refund'}
                            </Button>
                          )}
                      </>
                    )}

                    {/* C. SIZE EXCHANGE ACTIONS (No automatic refund!) */}
                    {req.requestType === 'EXCHANGE' && canManageExchanges && (
                      <>
                        {['PENDING', 'EXCHANGE_REQUESTED'].includes(req.status) &&
                          firstItem &&
                          req.requestedExchangeSize && (
                            <>
                              <Button
                                variant="primary"
                                size="sm"
                                disabled={isBusy}
                                onClick={() =>
                                  runAction(
                                    req.id,
                                    () =>
                                      approveAdminExchangeWithReservation(
                                        req.id,
                                        firstItem.sku,
                                        req.requestedExchangeSize!,
                                        firstItem.quantity || 1
                                      ),
                                    'Size exchange approved and replacement stock reserved.'
                                  )
                                }
                                leftIcon={<Scissors className="h-3.5 w-3.5" />}
                              >
                                Approve &amp; Reserve Stock
                              </Button>
                              <Button
                                variant="outline"
                                size="sm"
                                disabled={isBusy}
                                onClick={() =>
                                  runAction(
                                    req.id,
                                    () =>
                                      updateAdminReturnStatus(req.id, {
                                        status: 'REJECTED',
                                        adminNotes: noteValue || 'Size exchange rejected.',
                                      }),
                                    'Size exchange rejected.'
                                  )
                                }
                                leftIcon={<XCircle className="h-3.5 w-3.5" />}
                              >
                                Reject Exchange
                              </Button>
                            </>
                          )}

                        {['APPROVED', 'EXCHANGE_APPROVED'].includes(req.status) && (
                          <div className="flex flex-wrap items-center gap-2 w-full pt-2 border-t border-[#E8E5DF]">
                            <Input
                              label="Replacement Courier"
                              value={courierByRequest[req.id] ?? ''}
                              onChange={(e) =>
                                setCourierByRequest((p) => ({ ...p, [req.id]: e.target.value }))
                              }
                              placeholder="BlueDart / Delhivery"
                            />
                            <Input
                              label="Replacement AWB"
                              value={awbByRequest[req.id] ?? ''}
                              onChange={(e) =>
                                setAwbByRequest((p) => ({ ...p, [req.id]: e.target.value }))
                              }
                              placeholder="AWB12345678"
                            />
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={isBusy}
                              onClick={() =>
                                runAction(
                                  req.id,
                                  () =>
                                    dispatchExchangeReplacementAdmin(
                                      req.id,
                                      courierByRequest[req.id] || '',
                                      awbByRequest[req.id] || ''
                                    ),
                                  'Replacement size dispatched.'
                                )
                              }
                              leftIcon={<Truck className="h-3.5 w-3.5" />}
                            >
                              Dispatch Replacement
                            </Button>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Admin Review History */}
                {req.adminReviewHistory && req.adminReviewHistory.length > 0 && (
                  <div className="border-t border-[#E8E5DF] pt-3 space-y-1.5">
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#9E8975]">
                      Review History
                    </p>
                    <div className="space-y-1">
                      {req.adminReviewHistory.map((entry, idx) => (
                        <p key={idx} className="text-[11px] text-[#52504D]">
                          <span className="font-mono text-[#706E6B]">
                            {new Date(entry.timestamp).toLocaleString('en-IN')}
                          </span>{' '}
                          — {entry.from_status || 'INIT'} → <strong>{entry.to_status}</strong>
                          {entry.note ? ` (${entry.note})` : ''}
                        </p>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Explicit Refund Confirmation Modal */}
      <Modal
        isOpen={Boolean(refundTarget)}
        onClose={() => !isRefunding && setRefundTarget(null)}
        title="Confirm Razorpay Refund Execution"
        description={`Verify the exact refund amount for ${refundTarget?.requestNumber || order.orderNumber}. Remaining captured balance: ${formatINR(remainingRefundable)}.`}
        size="md"
        preventClose={isRefunding}
        footer={
          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setRefundTarget(null)}
              disabled={isRefunding}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              size="sm"
              onClick={handleConfirmRefund}
              isLoading={isRefunding}
            >
              Execute Razorpay Refund
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          <Input
            label={`Refund Amount (INR — Max ₹${remainingRefundable})`}
            type="number"
            min="1"
            max={String(remainingRefundable)}
            step="0.01"
            value={refundAmountInput}
            onChange={(e) => setRefundAmountInput(e.target.value)}
            disabled={isRefunding}
          />
          <Textarea
            label="Audit Note (Includes shipping/partial decision)"
            value={refundNotesInput}
            onChange={(e) => setRefundNotesInput(e.target.value)}
            rows={2}
            disabled={isRefunding}
          />
        </div>
      </Modal>
    </div>
  );
};
