'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Edit Campaign (/admin/marketing/campaigns/[campaignId]/edit)
// ==============================================================================

import React, { useState, useEffect, use } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Save, Megaphone, Image as ImageIcon } from 'lucide-react';
import { AdminPageHeader, ErrorState } from '@/components/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  fetchAdminCampaignById,
  updateAdminCampaign,
  type AdminCampaignItem,
} from '@/features/admin/services/admin-marketing-service';
import {
  fetchAdminProducts,
  fetchCollectionsForSelect,
  type AdminProductListItem,
  type CollectionOption,
} from '@/features/admin/services/admin-catalog-service';
import { useToast } from '@/components/shared';

interface PageProps {
  params: Promise<{ campaignId: string }>;
}

export default function EditCampaignPage({ params }: PageProps) {
  const resolvedParams = use(params);
  const campaignId = resolvedParams.campaignId;

  const router = useRouter();
  const { toast } = useToast();
  const { hasPermission, isSuperAdmin } = useStaffAuth();
  const canManage = isSuperAdmin || hasPermission('MARKETING_MANAGE');

  const [campaign, setCampaign] = useState<AdminCampaignItem | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [name, setName] = useState<string>('');
  const [slug, setSlug] = useState<string>('');
  const [subtitle, setSubtitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [heroImage, setHeroImage] = useState<string>('');
  const [provenanceTitle, setProvenanceTitle] = useState<string>('');
  const [provenanceDesc, setProvenanceDesc] = useState<string>('');
  const [ctaLabel, setCtaLabel] = useState<string>('Explore Campaign');
  const [ctaHref, setCtaHref] = useState<string>('/collections');
  const [featuredProductIds, setFeaturedProductIds] = useState<string[]>([]);
  const [featuredCollectionSlugs, setFeaturedCollectionSlugs] = useState<string[]>([]);
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');
  const [isActive, setIsActive] = useState<boolean>(true);

  const [allProducts, setAllProducts] = useState<AdminProductListItem[]>([]);
  const [allCollections, setAllCollections] = useState<CollectionOption[]>([]);

  useEffect(() => {
    Promise.all([
      fetchAdminCampaignById(campaignId),
      fetchAdminProducts({ pageSize: 100 }),
      fetchCollectionsForSelect(),
    ])
      .then(([c, prodRes, colls]) => {
        setAllProducts(prodRes.products || []);
        setAllCollections(colls || []);
        if (!c) {
          setError('Campaign not found.');
        } else {
          setCampaign(c);
          setName(c.name);
          setSlug(c.slug);
          setSubtitle(c.subtitle || '');
          setDescription(c.description || '');
          setHeroImage(c.heroImage || '');
          setProvenanceTitle(c.provenanceTitle || '');
          setProvenanceDesc(c.provenanceDesc || '');
          setCtaLabel(c.ctaLabel || 'Explore Campaign');
          setCtaHref(c.ctaHref || '/collections');
          setFeaturedProductIds(c.featuredProductIds || []);
          setFeaturedCollectionSlugs(c.featuredCollectionSlugs || []);
          setStartDate(c.startDate);
          setEndDate(c.endDate || '');
          setIsActive(c.isActive);
        }
        setIsLoading(false);
      })
      .catch((err) => {
        console.error('Failed to load campaign:', err);
        setError('Failed to load campaign details.');
        setIsLoading(false);
      });
  }, [campaignId]);

  const toggleFeaturedProduct = (id: string) => {
    setFeaturedProductIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleFeaturedCollection = (colSlug: string) => {
    setFeaturedCollectionSlugs((prev) =>
      prev.includes(colSlug)
        ? prev.filter((x) => x !== colSlug)
        : [...prev, colSlug]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Campaign name is required.');
      return;
    }
    if (!slug.trim()) {
      toast.error('Campaign URL slug is required.');
      return;
    }

    setIsSubmitting(true);
    try {
      await updateAdminCampaign(campaignId, {
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        subtitle: subtitle.trim() || undefined,
        description: description.trim() || undefined,
        heroImage: heroImage.trim() || undefined,
        provenanceTitle: provenanceTitle.trim() || undefined,
        provenanceDesc: provenanceDesc.trim() || undefined,
        ctaLabel: ctaLabel.trim() || 'Explore Campaign',
        ctaHref: ctaHref.trim() || '/collections',
        featuredProductIds,
        featuredCollectionSlugs,
        startDate,
        endDate: endDate || undefined,
        isActive,
      });

      toast.success(`Campaign "${name}" updated successfully.`);
      router.push('/admin/marketing/campaigns');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to update campaign';
      toast.error(msg);
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <div className="p-8 text-center text-[#706E6B]">Loading campaign...</div>;
  }

  if (error || !campaign) {
    return (
      <ErrorState
        title="Campaign Not Found"
        message={error || 'The requested campaign could not be found.'}
        onRetry={() => router.push('/admin/marketing/campaigns')}
      />
    );
  }

  if (!canManage) {
    return (
      <div className="p-8 text-center text-[#706E6B]">
        You do not have permission to edit marketing campaigns.
      </div>
    );
  }

  const validHeroPreview =
    heroImage.startsWith('https://') || heroImage.startsWith('http://');

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <AdminPageHeader
        title={`Edit Campaign: ${campaign.name}`}
        subtitle="Configure storefront campaign copy, imagery, featured products, and featured collections."
        breadcrumbs={[
          { label: 'Admin', href: '/admin' },
          { label: 'Marketing', href: '/admin/marketing' },
          { label: 'Campaigns', href: '/admin/marketing/campaigns' },
          { label: campaign.name, href: `/admin/marketing/campaigns/${campaign.id}/edit` },
        ]}
        actions={
          <Link
            href="/admin/marketing/campaigns"
            className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] rounded text-sm text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Campaigns
          </Link>
        }
      />

      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E8E5DF] rounded-lg p-6 shadow-sm space-y-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5">
              Campaign Name *
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5">
              URL Slug *
            </label>
            <input
              type="text"
              required
              value={slug}
              onChange={(e) =>
                setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))
              }
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded font-mono text-sm text-[#141413]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5">
              Subtitle / Season Tag
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="e.g. Autumn Campaign"
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413]"
            />
          </div>

          <div className="flex items-center gap-2 pt-6">
            <input
              type="checkbox"
              id="isActive"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-[#E8E5DF] accent-[#141413]"
            />
            <label
              htmlFor="isActive"
              className="text-sm font-medium text-[#141413] cursor-pointer"
            >
              Campaign is Active on Homepage
            </label>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5">
            Description
          </label>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-9">
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5">
              Campaign Feature Image URL (HTTPS)
            </label>
            <input
              type="url"
              value={heroImage}
              onChange={(e) => setHeroImage(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413]"
            />
          </div>
          <div className="md:col-span-3 flex items-center justify-center h-20 border border-[#E8E5DF] bg-[#FAF8F5] overflow-hidden relative">
            {validHeroPreview ? (
              <Image
                src={heroImage}
                alt="Campaign visual"
                fill
                sizes="160px"
                className="object-cover"
                unoptimized
              />
            ) : (
              <ImageIcon className="h-5 w-5 text-[#9E8975]" />
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5">
              CTA Button Label
            </label>
            <input
              type="text"
              value={ctaLabel}
              onChange={(e) => setCtaLabel(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5">
              CTA Destination Path
            </label>
            <input
              type="text"
              value={ctaHref}
              onChange={(e) => setCtaHref(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5">
              Craft Note Title (Optional)
            </label>
            <input
              type="text"
              value={provenanceTitle}
              onChange={(e) => setProvenanceTitle(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5">
              Craft Note Summary (Optional)
            </label>
            <input
              type="text"
              value={provenanceDesc}
              onChange={(e) => setProvenanceDesc(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413]"
            />
          </div>
        </div>

        {/* Featured Products & Collections */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2 border-t border-[#E8E5DF]">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Featured Products ({featuredProductIds.length})
            </p>
            <div className="border border-[#E8E5DF] max-h-52 overflow-y-auto divide-y divide-[#E8E5DF]">
              {allProducts.map((p) => (
                <label
                  key={p.id}
                  className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-[#FAF8F5] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={featuredProductIds.includes(p.id)}
                    onChange={() => toggleFeaturedProduct(p.id)}
                    className="accent-[#141413]"
                  />
                  <span className="truncate flex-1 text-[#141413]">{p.name}</span>
                  <span className="font-mono text-[10px] text-[#706E6B]">
                    ₹{p.basePrice.toLocaleString('en-IN')}
                  </span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-2">
              Featured Collections ({featuredCollectionSlugs.length})
            </p>
            <div className="border border-[#E8E5DF] max-h-52 overflow-y-auto divide-y divide-[#E8E5DF]">
              {allCollections.map((col) => (
                <label
                  key={col.id}
                  className="flex items-center gap-2 px-3 py-2 text-xs hover:bg-[#FAF8F5] cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={featuredCollectionSlugs.includes(col.slug)}
                    onChange={() => toggleFeaturedCollection(col.slug)}
                    className="accent-[#141413]"
                  />
                  <span className="truncate flex-1 text-[#141413]">{col.title}</span>
                  <span className="font-mono text-[10px] text-[#706E6B]">/{col.slug}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5">
              Start Date *
            </label>
            <input
              type="date"
              required
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#706E6B] mb-1.5">
              End Date (Optional)
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="w-full px-3 py-2 border border-[#E8E5DF] rounded text-sm text-[#141413]"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#E8E5DF]">
          <Link
            href="/admin/marketing/campaigns"
            className="px-4 py-2 border border-[#E8E5DF] rounded text-sm text-[#706E6B] hover:text-[#141413] hover:bg-[#F4F1EA]"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 px-5 py-2 bg-[#141413] text-white text-sm font-medium rounded hover:bg-[#2A2927] disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {isSubmitting ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
