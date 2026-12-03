'use client';

import type { MouseEvent } from 'react';
import { Share2 } from 'lucide-react';
import { toast } from '@/components/shared';

interface ProductShareProps {
  productName: string;
  productSlug: string;
  description?: string;
  compact?: boolean;
  className?: string;
}

export function ProductShare({
  productName,
  productSlug,
  description,
  compact = false,
  className = '',
}: ProductShareProps) {
  const handleShare = async (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();

    const url = new URL(`/products/${encodeURIComponent(productSlug)}`, window.location.origin).toString();
    const shortDescription = description?.trim().replace(/\s+/g, ' ').slice(0, 180);
    const text = [
      'Discover this product at Elavin Fashion Hub.',
      `Product: ${productName}`,
      shortDescription,
    ]
      .filter(Boolean)
      .join('\n\n');

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${productName} | Elavin Fashion Hub`,
          text,
          url,
        });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      toast.success('Product link copied', {
        description: 'Share it with someone who will love this piece.',
      });
    } catch {
      toast.error('Unable to copy the product link', {
        description: 'Please copy the product address from your browser.',
      });
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label={`Share ${productName}`}
      title={`Share ${productName}`}
      className={className}
    >
      <Share2 className="relative z-[1] h-3.5 w-3.5 shrink-0 stroke-[1.6] sm:h-4 sm:w-4" aria-hidden="true" />
      {!compact && <span>Share</span>}
    </button>
  );
}
