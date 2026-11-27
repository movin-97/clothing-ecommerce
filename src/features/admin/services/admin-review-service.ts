// ==============================================================================
// ELAVIN FASHION HUB — Admin Review Moderation Service
// Enforces review moderation without forging verified purchase provenance.
// ==============================================================================

import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { writeAuditLog } from './admin-audit-helper';

function getClient() {
  const client = getSupabaseBrowserClient();
  if (!client) {
    throw new Error('Supabase client is not available in current environment.');
  }
  return client;
}

export interface AdminReviewItem {
  id: string;
  productId: string;
  productName: string;
  productSlug: string;
  userId: string;
  orderId: string | null;
  orderItemRef: string;
  rating: number;
  title: string;
  comment: string;
  authorName: string;
  verifiedPurchase: boolean;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  adminNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export async function fetchAdminReviews(filters?: {
  status?: 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';
  search?: string;
  rating?: number | null;
}): Promise<AdminReviewItem[]> {
  const supabase = getClient();

  let query = supabase
    .from('product_reviews')
    .select(
      `
      id, product_id, user_id, order_id, order_item_ref,
      rating, title, comment, author_name, verified_purchase,
      status, admin_notes, created_at, updated_at,
      products ( name, slug )
    `
    )
    .order('created_at', { ascending: false });

  if (filters?.status && filters.status !== 'ALL') {
    query = query.eq('status', filters.status);
  }
  if (filters?.rating && filters.rating >= 1 && filters.rating <= 5) {
    query = query.eq('rating', filters.rating);
  }
  if (filters?.search && filters.search.trim()) {
    const term = filters.search.trim().replace(/,/g, ' ');
    query = query.or(
      `title.ilike.%${term}%,comment.ilike.%${term}%,author_name.ilike.%${term}%`
    );
  }

  const { data, error } = await query;
  if (error) {
    throw new Error(`Failed to fetch reviews: ${error.message}`);
  }

  return (data || []).map((row: Record<string, unknown>) => {
    const prod = row.products as { name?: string; slug?: string } | null;
    return {
      id: String(row.id),
      productId: String(row.product_id),
      productName: prod?.name || 'Product',
      productSlug: prod?.slug || String(row.product_id),
      userId: String(row.user_id),
      orderId: row.order_id ? String(row.order_id) : null,
      orderItemRef: String(row.order_item_ref || ''),
      rating: Number(row.rating || 5),
      title: String(row.title || ''),
      comment: String(row.comment || ''),
      authorName: String(row.author_name || 'Customer'),
      verifiedPurchase: Boolean(row.verified_purchase),
      status: (row.status as AdminReviewItem['status']) || 'PENDING',
      adminNotes: typeof row.admin_notes === 'string' ? row.admin_notes : null,
      createdAt: String(row.created_at || ''),
      updatedAt: String(row.updated_at || ''),
    };
  });
}

export async function moderateAdminReview(
  reviewId: string,
  status: 'APPROVED' | 'REJECTED',
  adminNotes?: string
): Promise<void> {
  const supabase = getClient();
  const { data: authData } = await supabase.auth.getUser();

  const { error } = await supabase
    .from('product_reviews')
    .update({
      status,
      admin_notes: adminNotes?.trim() || null,
      edited_by: authData.user?.id || null,
      edited_at: new Date().toISOString(),
    })
    .eq('id', reviewId);

  if (error) {
    throw new Error(`Unable to ${status.toLowerCase()} review: ${error.message}`);
  }

  await writeAuditLog(supabase, `REVIEW_${status}`, 'product_reviews', reviewId, {
    status,
    adminNotes: adminNotes || null,
  });
}

export async function updateAdminReviewContent(
  reviewId: string,
  patch: {
    rating: number;
    title: string;
    comment: string;
    authorName: string;
    status: 'PENDING' | 'APPROVED' | 'REJECTED';
    adminNotes?: string;
  }
): Promise<void> {
  const supabase = getClient();
  const { data: authData } = await supabase.auth.getUser();

  const { error } = await supabase
    .from('product_reviews')
    .update({
      rating: Math.min(5, Math.max(1, Math.round(patch.rating))),
      title: patch.title.trim(),
      comment: patch.comment.trim(),
      author_name: patch.authorName.trim(),
      status: patch.status,
      admin_notes: patch.adminNotes?.trim() || null,
      edited_by: authData.user?.id || null,
      edited_at: new Date().toISOString(),
    })
    .eq('id', reviewId);

  if (error) {
    throw new Error(`Failed to update review: ${error.message}`);
  }

  await writeAuditLog(supabase, 'REVIEW_EDITED', 'product_reviews', reviewId, {
    status: patch.status,
    rating: patch.rating,
  });
}

export async function deleteAdminReview(reviewId: string): Promise<void> {
  const supabase = getClient();
  const { error } = await supabase
    .from('product_reviews')
    .delete()
    .eq('id', reviewId);

  if (error) {
    throw new Error(`Failed to delete review: ${error.message}`);
  }

  await writeAuditLog(supabase, 'REVIEW_DELETED', 'product_reviews', reviewId, {});
}
