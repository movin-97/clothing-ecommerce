'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Admin Reviews Moderation Portal (/admin/reviews)
// ==============================================================================

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Star,
  Check,
  X,
  Edit3,
  Trash2,
  Search,
  ShieldCheck,
  MessageSquare,
} from 'lucide-react';
import { AdminPageHeader, ErrorState, InlineAlert } from '@/components/admin';
import { Button, Input, Textarea, Select, Spinner, toast } from '@/components/shared';
import {
  PermissionGuard,
  fetchAdminReviews,
  moderateAdminReview,
  updateAdminReviewContent,
  deleteAdminReview,
  type AdminReviewItem,
} from '@/features/admin';

type StatusTab = 'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED';

export default function AdminReviewsPage() {
  const [reviews, setReviews] = useState<AdminReviewItem[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusTab>('ALL');
  const [ratingFilter, setRatingFilter] = useState<string>('ALL');
  const [search, setSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editingReview, setEditingReview] = useState<AdminReviewItem | null>(null);
  const [editRating, setEditRating] = useState<number>(5);
  const [editTitle, setEditTitle] = useState<string>('');
  const [editComment, setEditComment] = useState<string>('');
  const [editAuthor, setEditAuthor] = useState<string>('');
  const [editStatus, setEditStatus] = useState<'PENDING' | 'APPROVED' | 'REJECTED'>('APPROVED');
  const [editNotes, setEditNotes] = useState<string>('');
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const loadReviews = useCallback(async () => {
    setIsLoading(true);
    try {
      const list = await fetchAdminReviews({
        status: statusFilter,
        rating: ratingFilter === 'ALL' ? null : Number(ratingFilter),
        search,
      });
      setReviews(list);
      setError(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to load reviews.');
    } finally {
      setIsLoading(false);
    }
  }, [statusFilter, ratingFilter, search]);

  useEffect(() => {
    let isMounted = true;
    fetchAdminReviews({
      status: statusFilter,
      rating: ratingFilter === 'ALL' ? null : Number(ratingFilter),
      search,
    })
      .then((list) => {
        if (!isMounted) return;
        setReviews(list);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!isMounted) return;
        setError(err instanceof Error ? err.message : 'Unable to load reviews.');
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [statusFilter, ratingFilter, search]);

  const handleModerate = async (id: string, nextStatus: 'APPROVED' | 'REJECTED') => {
    try {
      await moderateAdminReview(id, nextStatus);
      toast.success(
        nextStatus === 'APPROVED' ? 'Review approved and published' : 'Review rejected'
      );
      await loadReviews();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Action failed.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteAdminReview(id);
      toast.success('Review deleted.');
      await loadReviews();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Unable to delete review.');
    }
  };

  const openEditor = (rev: AdminReviewItem) => {
    setEditingReview(rev);
    setEditRating(rev.rating);
    setEditTitle(rev.title);
    setEditComment(rev.comment);
    setEditAuthor(rev.authorName);
    setEditStatus(rev.status);
    setEditNotes(rev.adminNotes || '');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReview) return;
    setIsSavingEdit(true);
    try {
      await updateAdminReviewContent(editingReview.id, {
        rating: editRating,
        title: editTitle,
        comment: editComment,
        authorName: editAuthor,
        status: editStatus,
        adminNotes: editNotes,
      });
      toast.success('Review updated.');
      setEditingReview(null);
      await loadReviews();
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Unable to save edits.');
    } finally {
      setIsSavingEdit(false);
    }
  };

  const pendingCount = reviews.filter((r) => r.status === 'PENDING').length;

  return (
    <PermissionGuard permission="REVIEW_VIEW">
      <div className="space-y-6">
        <AdminPageHeader
          title="Reviews Management"
          subtitle="Moderate verified-purchase customer reviews. Only delivered order items can generate reviews; approve, edit, reject, or delete submissions safely."
          breadcrumbs={[
            { label: 'Admin', href: '/admin' },
            { label: 'Catalog', href: '/admin/products' },
            { label: 'Reviews Management' },
          ]}
        />

        {pendingCount > 0 && statusFilter === 'ALL' && (
          <InlineAlert variant="warning" title="Reviews Awaiting Moderation">
            {pendingCount} verified review{pendingCount === 1 ? ' is' : 's are'} waiting in Pending state before appearing on the storefront.
          </InlineAlert>
        )}

        {/* Filter Bar */}
        <div className="bg-white border border-[#E8E5DF] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setStatusFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium uppercase tracking-wider border transition-colors cursor-pointer ${
                  statusFilter === tab
                    ? 'border-[#141413] bg-[#141413] text-white'
                    : 'border-[#E8E5DF] bg-white text-[#55534E] hover:text-[#141413]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#706E6B]" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, comment, author..."
                className="w-full h-9 pl-9 pr-3 border border-[#E8E5DF] bg-[#FBFBF9] text-xs text-[#141413]"
              />
            </div>

            <select
              value={ratingFilter}
              onChange={(e) => setRatingFilter(e.target.value)}
              className="h-9 px-3 border border-[#E8E5DF] bg-white text-xs text-[#141413]"
              aria-label="Filter by star rating"
            >
              <option value="ALL">All Ratings</option>
              <option value="5">5 Stars</option>
              <option value="4">4 Stars</option>
              <option value="3">3 Stars</option>
              <option value="2">2 Stars</option>
              <option value="1">1 Star</option>
            </select>
          </div>
        </div>

        {error && !isLoading && (
          <ErrorState title="Review Fetch Error" message={error} onRetry={loadReviews} />
        )}

        {/* Inline Edit Drawer / Card */}
        {editingReview && (
          <form
            onSubmit={handleSaveEdit}
            className="bg-white border-2 border-[#141413] p-6 space-y-4 shadow-sm"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#E8E5DF]">
              <div>
                <h2 className="font-serif text-lg text-[#141413]">
                  Edit Review for {editingReview.productName}
                </h2>
                <p className="text-xs text-[#706E6B]">
                  Order provenance &amp; verified purchase status remain locked by database integrity rules.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingReview(null)}
                className="text-[#706E6B] hover:text-[#141413] p-1 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Select
                label="Rating"
                value={String(editRating)}
                onChange={(e) => setEditRating(Number(e.target.value))}
                options={[
                  { value: '5', label: '5 Stars' },
                  { value: '4', label: '4 Stars' },
                  { value: '3', label: '3 Stars' },
                  { value: '2', label: '2 Stars' },
                  { value: '1', label: '1 Star' },
                ]}
              />
              <Select
                label="Moderation Status"
                value={editStatus}
                onChange={(e) =>
                  setEditStatus(e.target.value as 'PENDING' | 'APPROVED' | 'REJECTED')
                }
                options={[
                  { value: 'PENDING', label: 'PENDING' },
                  { value: 'APPROVED', label: 'APPROVED' },
                  { value: 'REJECTED', label: 'REJECTED' },
                ]}
              />
              <Input
                label="Author Name"
                value={editAuthor}
                onChange={(e) => setEditAuthor(e.target.value)}
                required
              />
            </div>

            <Input
              label="Review Headline"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              required
            />

            <Textarea
              label="Review Comment"
              value={editComment}
              onChange={(e) => setEditComment(e.target.value)}
              rows={3}
              required
            />

            <Input
              label="Internal Moderation Notes (Optional)"
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              placeholder="Optional reason or internal note..."
            />

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingReview(null)}
              >
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={isSavingEdit}>
                Save Changes
              </Button>
            </div>
          </form>
        )}

        {isLoading ? (
          <div className="bg-white border border-[#E8E5DF] p-12 text-center">
            <Spinner size="lg" className="mx-auto text-[#141413]" />
          </div>
        ) : reviews.length === 0 ? (
          <div className="bg-white border border-[#E8E5DF] p-12 text-center space-y-2">
            <MessageSquare className="h-8 w-8 text-[#9E8975] mx-auto" />
            <h3 className="font-serif text-xl text-[#141413]">No Reviews Found</h3>
            <p className="text-xs text-[#706E6B]">
              Verified customer reviews submitted after order delivery will appear here for moderation.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {reviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-white border border-[#E8E5DF] p-5 flex flex-col md:flex-row md:items-start justify-between gap-4"
              >
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider border ${
                        rev.status === 'APPROVED'
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                          : rev.status === 'REJECTED'
                          ? 'bg-rose-50 border-rose-200 text-rose-700'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      {rev.status}
                    </span>

                    <div className="flex items-center text-amber-500">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-3.5 w-3.5 ${
                            s <= rev.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-[#E8E5DF] fill-[#E8E5DF]'
                          }`}
                        />
                      ))}
                    </div>

                    <Link
                      href={`/products/${rev.productSlug}`}
                      target="_blank"
                      className="text-xs font-medium text-[#141413] underline hover:text-[#9E8975]"
                    >
                      {rev.productName}
                    </Link>

                    {rev.verifiedPurchase && (
                      <span className="inline-flex items-center gap-1 text-[10px] text-emerald-700 uppercase font-medium">
                        <ShieldCheck className="h-3 w-3" />
                        Verified Delivered Order
                      </span>
                    )}
                  </div>

                  <h3 className="font-serif text-base font-medium text-[#141413]">
                    {rev.title}
                  </h3>
                  <p className="text-xs text-[#55534E] leading-relaxed">{rev.comment}</p>

                  <div className="text-[11px] text-[#706E6B] flex flex-wrap gap-3 pt-1">
                    <span>By: <strong className="text-[#141413]">{rev.authorName}</strong></span>
                    {rev.orderItemRef && <span>Item Ref: {rev.orderItemRef}</span>}
                    <span>{new Date(rev.createdAt).toLocaleString('en-IN')}</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {rev.status !== 'APPROVED' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={() => handleModerate(rev.id, 'APPROVED')}
                      leftIcon={<Check className="h-3.5 w-3.5" />}
                    >
                      Approve
                    </Button>
                  )}
                  {rev.status !== 'REJECTED' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleModerate(rev.id, 'REJECTED')}
                      leftIcon={<X className="h-3.5 w-3.5" />}
                    >
                      Reject
                    </Button>
                  )}
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => openEditor(rev)}
                    leftIcon={<Edit3 className="h-3.5 w-3.5" />}
                  >
                    Edit
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleDelete(rev.id)}
                    className="text-rose-700 border-rose-200 hover:bg-rose-50"
                    leftIcon={<Trash2 className="h-3.5 w-3.5" />}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </PermissionGuard>
  );
}
