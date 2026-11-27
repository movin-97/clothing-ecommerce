'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Star,
  ShieldCheck,
  PenLine,
  X,
  AlertCircle,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { Button, Input, Textarea, Select, toast } from '@/components/shared';
import {
  fetchProductReviews,
  checkUserReviewEligibility,
  submitProductReview,
  type ProductReview,
  type ReviewEligibility,
} from '../services/review-service';

interface ProductReviewsSectionProps {
  productId: string;
  productName: string;
}

export function ProductReviewsSection({
  productId,
  productName,
}: ProductReviewsSectionProps) {
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [averageRating, setAverageRating] = useState<number>(0);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const [eligibility, setEligibility] = useState<ReviewEligibility>({
    canReview: false,
    alreadyReviewed: false,
    hasPendingSubmission: false,
    isAuthenticated: false,
    eligiblePurchases: [],
  });
  const [selectedOrderItemKey, setSelectedOrderItemKey] = useState<string>('');
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [rating, setRating] = useState<number>(5);
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const [title, setTitle] = useState<string>('');
  const [comment, setComment] = useState<string>('');
  const [authorName, setAuthorName] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedNotice, setSubmittedNotice] = useState<boolean>(false);

  const refreshReviews = useCallback(async () => {
    try {
      const data = await fetchProductReviews(productId);
      setReviews(data.reviews);
      setAverageRating(data.averageRating);
      setTotalCount(data.totalCount);
      const updatedEligibility = await checkUserReviewEligibility(productId);
      setEligibility(updatedEligibility);
      if (updatedEligibility.eligiblePurchases.length > 0) {
        const first = updatedEligibility.eligiblePurchases[0];
        setSelectedOrderItemKey(`${first.orderId}|||${first.orderItemRef}`);
      }
    } catch (err) {
      console.warn('[ProductReviewsSection] Refresh error:', err);
    }
  }, [productId]);

  useEffect(() => {
    let isMounted = true;
    fetchProductReviews(productId)
      .then((data) => {
        if (!isMounted) return;
        setReviews(data.reviews);
        setAverageRating(data.averageRating);
        setTotalCount(data.totalCount);
        setIsLoading(false);
      })
      .catch((err) => {
        if (!isMounted) return;
        console.warn('[ProductReviewsSection] Load error:', err);
        setIsLoading(false);
      });

    checkUserReviewEligibility(productId)
      .then((res) => {
        if (!isMounted) return;
        setEligibility(res);
        if (res.eligiblePurchases.length > 0) {
          const first = res.eligiblePurchases[0];
          setSelectedOrderItemKey(`${first.orderId}|||${first.orderItemRef}`);
        }
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [productId]);

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !comment.trim()) {
      setFormError('Please provide both a review headline and detailed feedback.');
      return;
    }

    const [orderId, orderItemRef] = selectedOrderItemKey.split('|||');
    if (!orderId || !orderItemRef) {
      setFormError('Please select a delivered purchase order to review.');
      return;
    }

    setIsSubmitting(true);
    setFormError(null);

    try {
      await submitProductReview({
        productId,
        orderId,
        orderItemRef,
        rating,
        title,
        comment,
        authorName,
      });

      setSubmittedNotice(true);
      setTitle('');
      setComment('');
      toast.success('Review Submitted for Moderation', {
        description:
          'Your verified review is queued for approval and will appear once published.',
      });

      await refreshReviews();
      setIsFormOpen(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to submit review.';
      setFormError(msg);
      toast.error('Review Submission Failed', { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      id="reviews-section"
      className="pt-14 pb-12 border-t border-[#E8E5DF]"
    >
      {/* Header & Overall Rating Summary */}
      <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 pb-6 border-b border-[#E8E5DF] gap-6">
        <div className="space-y-2">
          <span className="text-[11px] font-medium tracking-[0.2em] uppercase text-[#9E8975]">
            Customer Impressions
          </span>
          <h2 className="font-serif text-2xl sm:text-3xl font-normal text-[#141413]">
            Verified Reviews &amp; Ratings
          </h2>
          <div className="flex items-center gap-3 pt-1">
            <div className="flex items-center text-amber-500">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  className={`h-4 w-4 ${
                    star <= Math.round(averageRating || 0)
                      ? 'fill-amber-400 text-amber-400'
                      : 'text-[#E8E5DF] fill-[#E8E5DF]'
                  }`}
                />
              ))}
            </div>
            <span className="font-serif text-lg font-medium text-[#141413]">
              {totalCount > 0 ? averageRating.toFixed(1) : 'No Ratings Yet'}
            </span>
            <span className="text-xs text-[#55534E]">
              ({totalCount} {totalCount === 1 ? 'verified review' : 'verified reviews'})
            </span>
          </div>
        </div>

        {/* Action Button or Eligibility Status */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          {eligibility.canReview && !isFormOpen && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsFormOpen(true)}
              leftIcon={<PenLine className="h-3.5 w-3.5 text-[#9E8975]" />}
              className="border-[#141413] text-xs uppercase tracking-wider"
            >
              Write a Review
            </Button>
          )}

          {!eligibility.isAuthenticated && (
            <div className="text-xs text-[#55534E]">
              <Link
                href="/login"
                className="text-[#141413] underline font-medium hover:text-[#9E8975]"
              >
                Sign in
              </Link>{' '}
              after delivery to share a verified review.
            </div>
          )}

          {eligibility.isAuthenticated &&
            (submittedNotice || eligibility.hasPendingSubmission) && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-50 text-amber-900 text-xs border border-amber-200">
                <Clock className="h-3.5 w-3.5 text-amber-700" />
                <span>Review pending moderation approval</span>
              </span>
            )}

          {eligibility.isAuthenticated &&
            eligibility.alreadyReviewed &&
            !eligibility.hasPendingSubmission && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#F4F1EA] text-[#141413] text-xs border border-[#E8E5DF]">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                <span>You have reviewed your delivered purchase.</span>
              </span>
            )}

          {eligibility.isAuthenticated &&
            !eligibility.canReview &&
            !eligibility.alreadyReviewed && (
              <span className="text-xs text-[#55534E] italic">
                Reviews unlock once your order containing this piece is delivered.
              </span>
            )}
        </div>
      </div>

      {/* Review Submission Form */}
      {isFormOpen && (
        <div className="mb-10 bg-white border border-[#E8E5DF] p-6 sm:p-8 shadow-xs">
          <div className="flex items-center justify-between pb-4 border-b border-[#E8E5DF] mb-6">
            <div>
              <h3 className="font-serif text-lg text-[#141413]">
                Write a Review for {productName}
              </h3>
              <p className="text-xs text-[#55534E] mt-0.5">
                Delivered purchase verified. Reviews are published after admin moderation.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="p-1 text-[#55534E] hover:text-[#141413] transition-colors cursor-pointer"
              aria-label="Close review form"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {formError && (
            <div className="mb-6 flex items-center gap-2 p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmitReview} className="space-y-5">
            {eligibility.eligiblePurchases.length > 0 && (
              <Select
                label="Delivered Order Purchase"
                value={selectedOrderItemKey}
                onChange={(e) => setSelectedOrderItemKey(e.target.value)}
                options={eligibility.eligiblePurchases.map((p) => ({
                  value: `${p.orderId}|||${p.orderItemRef}`,
                  label: `Order #${p.orderNumber} (${p.selectedColor}, Size ${p.selectedSize})`,
                }))}
              />
            )}

            <div>
              <label className="block text-xs uppercase tracking-wider font-medium text-[#141413] mb-2">
                Rating <span className="text-red-500">*</span>
              </label>
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = (hoverRating !== null ? hoverRating : rating) >= star;
                  return (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverRating(star)}
                      onMouseLeave={() => setHoverRating(null)}
                      onClick={() => setRating(star)}
                      className="p-1 focus:outline-none transition-transform hover:scale-110 cursor-pointer"
                      aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                    >
                      <Star
                        className={`h-6 w-6 ${
                          active
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-[#E8E5DF] fill-[#E8E5DF]'
                        }`}
                      />
                    </button>
                  );
                })}
                <span className="text-xs text-[#141413] ml-2 font-medium">
                  {rating}/5
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Review Headline"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Beautiful Fabric & Great Fit"
                required
              />
              <Input
                label="Display Name"
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="e.g. Ananya S., Mumbai"
              />
            </div>

            <Textarea
              label="Your Review"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share feedback on fabric quality, fit, color, and finishing..."
              rows={4}
              required
            />

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E8E5DF]">
              <button
                type="button"
                onClick={() => setIsFormOpen(false)}
                className="px-4 py-2 border border-[#E8E5DF] text-xs uppercase tracking-wider text-[#55534E] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                isLoading={isSubmitting}
                loadingText="Submitting..."
                className="text-xs uppercase tracking-wider px-6"
              >
                Submit Review
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Reviews List */}
      {isLoading ? (
        <div className="py-10 text-center text-xs text-[#55534E]">
          Loading verified reviews...
        </div>
      ) : reviews.length === 0 ? (
        <div className="py-10 text-center space-y-2 border border-dashed border-[#E8E5DF] bg-[#FBFBF9] p-8">
          <p className="font-serif text-lg text-[#141413]">Customer Reviews</p>
          <p className="text-xs text-[#55534E] max-w-md mx-auto leading-relaxed">
            No approved reviews yet. Verified buyers can share a review once their order is delivered.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {reviews.map((rev) => {
            const dateStr = new Date(rev.createdAt).toLocaleDateString('en-IN', {
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            });

            return (
              <article
                key={rev.id}
                className="bg-white border border-[#E8E5DF] p-6 shadow-2xs space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center text-amber-500">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-3.5 w-3.5 ${
                          star <= rev.rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-[#E8E5DF] fill-[#E8E5DF]'
                        }`}
                      />
                    ))}
                  </div>
                  <span className="text-[11px] text-[#706E6B] font-mono">
                    {dateStr}
                  </span>
                </div>

                <div className="space-y-1">
                  <h4 className="font-serif text-base font-medium text-[#141413]">
                    {rev.title}
                  </h4>
                  <p className="text-xs text-[#55534E] leading-relaxed">
                    {rev.comment}
                  </p>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[#E8E5DF] text-xs">
                  <span className="font-medium text-[#141413]">
                    {rev.authorName}
                  </span>
                  {rev.verifiedPurchase && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-emerald-800 font-medium tracking-wider uppercase">
                      <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                      <span>Verified Purchase</span>
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
