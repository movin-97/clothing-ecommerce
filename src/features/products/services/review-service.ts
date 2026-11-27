import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export interface ProductReview {
  id: string;
  productId: string;
  userId: string;
  orderId?: string | null;
  orderItemRef?: string;
  rating: number;
  title: string;
  comment: string;
  authorName: string;
  verifiedPurchase: boolean;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
}

export interface EligibleReviewPurchase {
  orderId: string;
  orderNumber: string;
  deliveredAt: string;
  orderItemRef: string;
  selectedSize: string;
  selectedColor: string;
  alreadyReviewed: boolean;
}

export interface ReviewEligibility {
  canReview: boolean;
  alreadyReviewed: boolean;
  hasPendingSubmission: boolean;
  isAuthenticated: boolean;
  eligiblePurchases: EligibleReviewPurchase[];
  reason?: string;
}

/**
 * Fetch approved reviews for a given product (plus caller's own pending reviews so they see feedback).
 */
export async function fetchProductReviews(productId: string): Promise<{
  reviews: ProductReview[];
  averageRating: number;
  totalCount: number;
}> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return { reviews: [], averageRating: 0, totalCount: 0 };
  }

  const { data, error } = await supabase
    .from('product_reviews')
    .select(
      'id, product_id, user_id, order_id, order_item_ref, rating, title, comment, author_name, verified_purchase, status, created_at'
    )
    .eq('product_id', productId)
    .eq('status', 'APPROVED')
    .order('created_at', { ascending: false });

  if (error || !data) {
    console.warn('[ReviewService] Error loading reviews:', error);
    return { reviews: [], averageRating: 0, totalCount: 0 };
  }

  const reviews: ProductReview[] = data.map((r: Record<string, unknown>) => ({
    id: String(r.id),
    productId: String(r.product_id),
    userId: String(r.user_id),
    orderId: r.order_id ? String(r.order_id) : null,
    orderItemRef: r.order_item_ref ? String(r.order_item_ref) : '',
    rating: Number(r.rating) || 5,
    title: String(r.title || ''),
    comment: String(r.comment || ''),
    authorName: String(r.author_name || 'Elavin Customer'),
    verifiedPurchase: Boolean(r.verified_purchase),
    status: (r.status as ProductReview['status']) || 'APPROVED',
    createdAt: String(r.created_at || ''),
  }));

  const totalCount = reviews.length;
  const averageRating =
    totalCount > 0
      ? Number(
          (reviews.reduce((acc, r) => acc + r.rating, 0) / totalCount).toFixed(1)
        )
      : 0;

  return { reviews, averageRating, totalCount };
}

/**
 * Checks whether the signed-in user has DELIVERED orders containing this product
 * with at least one unreviewed order-item purchase.
 */
export async function checkUserReviewEligibility(
  productId: string
): Promise<ReviewEligibility> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    return {
      canReview: false,
      alreadyReviewed: false,
      hasPendingSubmission: false,
      isAuthenticated: false,
      eligiblePurchases: [],
    };
  }

  const { data: authData } = await supabase.auth.getUser();
  const user = authData?.user;

  if (!user) {
    return {
      canReview: false,
      alreadyReviewed: false,
      hasPendingSubmission: false,
      isAuthenticated: false,
      eligiblePurchases: [],
      reason: 'Sign in to review delivered purchases.',
    };
  }

  // Query caller's own pending reviews for feedback clarity
  const { data: myPending } = await supabase
    .from('product_reviews')
    .select('id')
    .eq('product_id', productId)
    .eq('user_id', user.id)
    .eq('status', 'PENDING');

  const hasPendingSubmission = Boolean(myPending && myPending.length > 0);

  // Authoritative DELIVERED-only order-item eligibility via DB RPC
  const { data: rpcRows, error: rpcError } = await supabase.rpc(
    'get_eligible_review_purchases',
    { p_product_id: productId }
  );

  let purchases: EligibleReviewPurchase[] = [];

  if (!rpcError && Array.isArray(rpcRows)) {
    purchases = rpcRows.map((row: Record<string, unknown>) => ({
      orderId: String(row.order_id),
      orderNumber: String(row.order_number || ''),
      deliveredAt: String(row.delivered_at || ''),
      orderItemRef: String(row.order_item_ref || ''),
      selectedSize: String(row.selected_size || 'Standard'),
      selectedColor: String(row.selected_color || 'Classic'),
      alreadyReviewed: Boolean(row.already_reviewed),
    }));
  } else {
    // Fallback strictly restricted to DELIVERED orders only
    const { data: orders } = await supabase
      .from('orders')
      .select('id, order_number, items, order_status, delivered_at, updated_at, created_at')
      .eq('customer_id', user.id)
      .eq('order_status', 'DELIVERED');

    const { data: myReviews } = await supabase
      .from('product_reviews')
      .select('order_id, order_item_ref')
      .eq('product_id', productId)
      .eq('user_id', user.id);

    const reviewedKeys = new Set(
      (myReviews || []).map(
        (r: Record<string, unknown>) => `${r.order_id}::${r.order_item_ref}`
      )
    );

    for (const o of orders || []) {
      const items = Array.isArray(o.items) ? o.items : [];
      for (const it of items) {
        if (it?.productId === productId || it?.id === productId) {
          const refKey = `${productId}::${it.selectedSize || 'STD'}::${it.selectedColor || 'DEF'}`;
          purchases.push({
            orderId: String(o.id),
            orderNumber: String(o.order_number || String(o.id).slice(0, 8)),
            deliveredAt: String(o.delivered_at || o.updated_at || o.created_at),
            orderItemRef: refKey,
            selectedSize: String(it.selectedSize || 'Standard'),
            selectedColor: String(it.selectedColor || 'Classic'),
            alreadyReviewed: reviewedKeys.has(`${o.id}::${refKey}`),
          });
        }
      }
    }
  }

  const unreviewed = purchases.filter((p) => !p.alreadyReviewed);
  const alreadyReviewed = purchases.length > 0 && unreviewed.length === 0;

  return {
    canReview: unreviewed.length > 0,
    alreadyReviewed,
    hasPendingSubmission,
    isAuthenticated: true,
    eligiblePurchases: unreviewed,
    reason:
      unreviewed.length > 0
        ? undefined
        : alreadyReviewed
        ? 'All delivered purchases of this piece have already been reviewed.'
        : 'Only customers with a delivered order containing this piece can submit a review.',
  };
}

/**
 * Submits a customer review for a specific delivered order item in PENDING status.
 * Admin moderates & publishes reviews from /admin/reviews.
 */
export async function submitProductReview(input: {
  productId: string;
  orderId: string;
  orderItemRef: string;
  rating: number;
  title: string;
  comment: string;
  authorName: string;
}): Promise<ProductReview> {
  const supabase = getSupabaseBrowserClient();
  if (!supabase) {
    throw new Error('Supabase client unavailable.');
  }

  const { data: authData } = await supabase.auth.getUser();
  const user = authData?.user;
  if (!user) {
    throw new Error('Authentication required to submit a review.');
  }

  if (!input.orderId || !input.orderItemRef) {
    throw new Error('Verified delivered order reference is required to submit a review.');
  }

  const payload = {
    product_id: input.productId,
    user_id: user.id,
    order_id: input.orderId,
    order_item_ref: input.orderItemRef,
    rating: Math.min(5, Math.max(1, Math.round(input.rating))),
    title: input.title.trim(),
    comment: input.comment.trim(),
    author_name:
      input.authorName.trim() ||
      user.user_metadata?.full_name ||
      'Elavin Customer',
    verified_purchase: true,
    status: 'PENDING',
  };

  const { data, error } = await supabase
    .from('product_reviews')
    .insert([payload])
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('You have already reviewed this purchased order item.');
    }
    if (error.code === '42501') {
      throw new Error(
        'Reviews are strictly restricted to delivered orders containing this item.'
      );
    }
    throw new Error(`Failed to submit review: ${error.message}`);
  }

  return {
    id: data.id,
    productId: data.product_id,
    userId: data.user_id,
    orderId: data.order_id,
    orderItemRef: data.order_item_ref,
    rating: data.rating,
    title: data.title,
    comment: data.comment,
    authorName: data.author_name,
    verifiedPurchase: data.verified_purchase,
    status: data.status,
    createdAt: data.created_at,
  };
}
