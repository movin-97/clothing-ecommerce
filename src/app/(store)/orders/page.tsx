'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Breadcrumb, Button, Input, Spinner } from '@/components/shared';
import { Package, Search, Truck, CheckCircle2, Clock, MapPin, ExternalLink, ArrowRight } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { useAuth } from '@/features/authentication';

interface OrderLookupResult {
  id: string;
  orderNumber: string;
  status: string;
  cancellationReason?: string | null;
  refundStatus?: string | null;
  refundAmount?: number;
  createdAt: string;
  total: number;
  courierName?: string | null;
  trackingNumber?: string | null;
  items?: Array<{
    title: string;
    quantity: number;
    price: number;
    size?: string;
  }>;
}

export default function OrderTrackingPortalPage() {
  const { user } = useAuth();
  const [orderQuery, setOrderQuery] = useState('');
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderData, setOrderData] = useState<OrderLookupResult | null>(null);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!orderQuery.trim()) {
      setError('Please provide your Order Identifier.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setOrderData(null);

    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        throw new Error('Supabase client is not available in current environment');
      }
      const cleanQuery = orderQuery.trim();
      const isUUID = cleanQuery.includes('-') && cleanQuery.length === 36;

      // Query order by UUID or reference
      let query = supabase
        .from('orders')
        .select(`
          id,
          order_status,
          payment_status,
          cancellation_reason,
          refund_status,
          refund_amount,
          courier_name,
          tracking_number,
          estimated_total,
          items,
          delivery_address,
          razorpay_order_id,
          created_at
        `);

      if (isUUID) {
        query = query.eq('id', cleanQuery);
      } else {
        const cleanRef = cleanQuery.replace(/^ORD-?/i, '');
        query = query.or(`razorpay_order_id.ilike.%${cleanQuery}%,id.ilike.%${cleanRef}%`);
      }

      const { data, error: queryErr } = await query.limit(1).maybeSingle();

      if (queryErr) {
        throw queryErr;
      }

      if (!data) {
        setError('No order found matching the provided reference. Please verify your order number or log in.');
        return;
      }

      const addr = (data.delivery_address || {}) as Record<string, unknown>;
      const customerEmail = String(addr.email || '');
      const customerPhone = String(addr.phone || '');

      // Verify email or phone if provided
      if (emailOrPhone.trim()) {
        const check = emailOrPhone.trim().toLowerCase();
        const matchesEmail = customerEmail && customerEmail.toLowerCase().includes(check);
        const matchesPhone = customerPhone && customerPhone.includes(check);
        if (!matchesEmail && !matchesPhone) {
          setError('The contact credential does not correspond with this order record.');
          return;
        }
      }

      const rawItems = (Array.isArray(data.items) ? data.items : []) as Record<string, unknown>[];

      setOrderData({
        id: data.id,
        orderNumber: `ORD-${data.id.slice(0, 8).toUpperCase()}`,
        status: data.order_status || 'PROCESSING',
        cancellationReason: (data as any).cancellation_reason || null,
        refundStatus: (data as any).refund_status || null,
        refundAmount: Number((data as any).refund_amount || 0),
        createdAt: new Date(data.created_at).toLocaleDateString('en-IN', {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        }),
        total: Number(data.estimated_total) || 0,
        courierName: (data as any).courier_name || undefined,
        trackingNumber: (data as any).tracking_number || undefined,
        items: rawItems.map((i) => ({
          title: (i.name as string) || (i.title as string) || 'Elavin Garment',
          quantity: Number(i.quantity) || 1,
          price: Number(i.price) || 0,
          size: (i.size as string) || (i.selectedSize as string) || 'M',
        })),
      });
    } catch (err: any) {
      setError('Unable to fetch order status. Please contact our client concierge for assistance.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: 'Order Tracking Portal' },
          ]}
          className="mb-8"
        />

        <header className="mb-10 border-b border-[#E8E5DF] pb-8">
          <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
            Transit Intelligence
          </span>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
            Track Your Order
          </h1>
          <p className="mt-3 text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
            Monitor real-time fulfillment, central warehouse dispatch, and live courier tracking coordinates.
          </p>
        </header>

        {user && (
          <div className="mb-8 p-4 bg-[#F4F1EA] border border-[#E8E5DF] flex items-center justify-between">
            <span className="text-xs text-[#141413]">
              Logged in as <strong className="font-medium">{user.email}</strong>. View all past orders in your account portal.
            </span>
            <Link href="/account/orders" className="text-xs font-semibold uppercase tracking-wider text-[#9E8975] hover:text-[#141413] flex items-center gap-1">
              <span>View Order History</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        )}

        {/* Lookup Card */}
        <div className="bg-white border border-[#E8E5DF] p-6 sm:p-8 mb-12 shadow-2xs">
          <form onSubmit={handleLookup} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-[#141413] uppercase tracking-wider block">
                  Order Identifier *
                </label>
                <Input
                  type="text"
                  required
                  placeholder="e.g. ORD-20260101 or Order UUID"
                  value={orderQuery}
                  onChange={(e) => setOrderQuery(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-[11px] font-medium text-[#141413] uppercase tracking-wider block">
                  Billing Email or Phone
                </label>
                <Input
                  type="text"
                  placeholder="e.g. ananya@example.com or +91 98..."
                  value={emailOrPhone}
                  onChange={(e) => setEmailOrPhone(e.target.value)}
                />
              </div>
            </div>

            {error && (
              <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] p-3 border border-[#FECACA] rounded-xs">
                {error}
              </p>
            )}

            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full sm:w-auto mt-2"
              disabled={isLoading}
            >
              {isLoading ? (
                <>
                  <Spinner size="sm" className="mr-2" />
                  <span>Locating Order...</span>
                </>
              ) : (
                <>
                  <Search className="h-3.5 w-3.5 mr-2" />
                  <span>Track Parcel</span>
                </>
              )}
            </Button>
          </form>
        </div>

        {/* Order Details Result Surface */}
        {orderData && (
          <div className="bg-white border border-[#E8E5DF] p-6 sm:p-8 space-y-8 animate-in fade-in duration-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-6 border-b border-[#E8E5DF] gap-4">
              <div>
                <span className="text-[10px] uppercase font-mono tracking-wider text-[#9E8975] block">
                  Order Reference
                </span>
                <h3 className="font-serif text-xl sm:text-2xl text-[#141413] mt-0.5">
                  {orderData.orderNumber}
                </h3>
                <span className="text-xs text-[#706E6B] font-light mt-1 block">
                  Placed on {orderData.createdAt} &middot; Total: ₹{orderData.total.toLocaleString('en-IN')}
                </span>
              </div>

              <div className="inline-flex items-center px-3 py-1 bg-[#F4F1EA] text-[#141413] text-xs font-semibold uppercase tracking-wider rounded-xs border border-[#E8E5DF]">
                {orderData.status}
              </div>
            </div>

            {/* Cancellation Notice (when cancelled) */}
            {orderData.status === 'CANCELLED' ? (
              <div className="p-5 bg-[#FEF2F2] border border-[#FECACA] space-y-2 text-xs">
                <p className="font-semibold uppercase tracking-wider text-[#B91C1C]">
                  Order Cancelled Prior to Dispatch
                </p>
                {orderData.cancellationReason && (
                  <p className="text-[#7F1D1D]">
                    <strong>Reason:</strong> {orderData.cancellationReason}
                  </p>
                )}
                {orderData.refundStatus && orderData.refundStatus !== 'NONE' && (
                  <p className="text-[#141413]">
                    <strong>Refund Status:</strong> {orderData.refundStatus.replace(/_/g, ' ')}
                    {orderData.refundAmount && orderData.refundAmount > 0
                      ? ` (₹${orderData.refundAmount.toLocaleString('en-IN')})`
                      : ''}
                  </p>
                )}
              </div>
            ) : (
              /* Courier Dispatch Information */
              <div className="p-5 bg-[#FAF8F5] border border-[#E8E5DF] space-y-3">
                <div className="flex items-center gap-2 text-[#9E8975]">
                  <Truck className="h-4 w-4" />
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#141413]">
                    Carrier Logistics
                  </span>
                </div>
                {['SHIPPED', 'OUT_FOR_DELIVERY'].includes(orderData.status) && (
                  <p className="text-xs text-[#141413] bg-white border border-[#E8E5DF] px-3 py-2">
                    This order has already been dispatched and cannot be cancelled.
                  </p>
                )}
                {orderData.status === 'DELIVERED' && (
                  <p className="text-xs text-[#141413] bg-white border border-[#E8E5DF] px-3 py-2">
                    Delivered: Size Exchange Only is available from My Account → Orders (normal product returns are not accepted).
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                  <div>
                    <span className="text-[#706E6B] block">Carrier Partner:</span>
                    <span className="font-medium text-[#141413]">
                      {orderData.courierName || 'Pending Courier Assignment'}
                    </span>
                  </div>
                  <div>
                    <span className="text-[#706E6B] block">Air Waybill (AWB):</span>
                    <span className="font-mono text-[#141413] font-medium">
                      {orderData.trackingNumber || 'Pending Courier Pickup Scan'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Item List */}
            {orderData.items && orderData.items.length > 0 && (
              <div className="space-y-3">
                <h4 className="font-serif text-base text-[#141413]">Purchased Silhouettes</h4>
                <div className="divide-y divide-[#E8E5DF] border-y border-[#E8E5DF]">
                  {orderData.items.map((item, idx) => (
                    <div key={idx} className="py-3 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-medium text-[#141413] block">{item.title}</span>
                        {item.size && <span className="text-[#706E6B]">Size: {item.size} &middot; Qty: {item.quantity}</span>}
                      </div>
                      <span className="font-medium text-[#141413]">
                        ₹{(item.price * item.quantity).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
