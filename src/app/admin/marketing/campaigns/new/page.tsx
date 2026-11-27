'use client';

// ==============================================================================
// ELAVIN FASHION HUB — Admin New Campaign Portal (/admin/marketing/campaigns/new)
// Supports dynamic storefront showcase: hero image, subtitle, CTA, featured products & collections.
// ==============================================================================

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  Megaphone,
  ArrowLeft,
  Save,
  Calendar,
  Sparkles,
  Image as ImageIcon,
} from 'lucide-react';
import { AdminPageHeader, InlineAlert } from '@/components/admin';
import { PermissionGuard } from '@/features/admin';
import { useStaffAuth } from '@/features/admin/context/StaffAuthContext';
import {
  createAdminCampaign,
  type CreateCampaignPayload,
} from '@/features/admin/services/admin-marketing-service';
import {
  fetchAdminProducts,
  fetchCollectionsForSelect,
  type AdminProductListItem,
  type CollectionOption,
} from '@/features/admin/services/admin-catalog-service';
import { Button, Input, Textarea, Select, toast } from '@/components/shared';

const TODAY_DATE = new Date().toISOString().slice(0, 10);

export default function AdminNewCampaignPage() {
  const router = useRouter();
  const { staffUser } = useStaffAuth();

  const [name, setName] = useState<string>('');
  const [slug, setSlug] = useState<string>('');
  const [subtitle, setSubtitle] = useState<string>('Autumn Campaign');
  const [description, setDescription] = useState<string>('');
  const [heroImage, setHeroImage] = useState<string>('');
  const [provenanceTitle, setProvenanceTitle] = useState<string>('');
  const [provenanceDesc, setProvenanceDesc] = useState<string>('');
  const [ctaLabel, setCtaLabel] = useState<string>('Explore Campaign');
  const [ctaHref, setCtaHref] = useState<string>('/collections');
  const [featuredProductIds, setFeaturedProductIds] = useState<string[]>([]);
  const [featuredCollectionSlugs, setFeaturedCollectionSlugs] = useState<string[]>([]);
  const [startDate, setStartDate] = useState<string>(TODAY_DATE);
  const [endDate, setEndDate] = useState<string>('');
  const [isActive, setIsActive] = useState<boolean>(true);

  const [allProducts, setAllProducts] = useState<AdminProductListItem[]>([]);
  const [allCollections, setAllCollections] = useState<CollectionOption[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetchAdminProducts({ pageSize: 100 }),
      fetchCollectionsForSelect(),
    ])
      .then(([prodRes, colls]) => {
        setAllProducts(prodRes.products || []);
        setAllCollections(colls || []);
      })
      .catch(() => {});
  }, []);

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setName(val);
    const generated = val
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    setSlug(generated);
  };

  const handleSlugChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-');
    setSlug(val);
  };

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
    setError(null);

    const cleanName = name.trim();
    if (!cleanName) {
      setError('Campaign name is required.');
      return;
    }

    const cleanSlug = slug.trim().replace(/^-|-$/g, '');
    if (!cleanSlug) {
      setError('Valid URL slug is required.');
      return;
    }

    if (!startDate) {
      setError('Campaign start date is required.');
      return;
    }

    if (endDate && endDate < startDate) {
      setError('End date cannot be earlier than start date.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload: CreateCampaignPayload = {
        name: cleanName,
        slug: cleanSlug,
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
      };

      await createAdminCampaign(payload, staffUser?.email);
      toast.success('Campaign Created Successfully', {
        description: `Campaign "${cleanName}" is saved and ready for storefront showcase.`,
      });
      router.push('/admin/marketing/campaigns');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to create campaign.';
      setError(msg);
      toast.error('Creation Failed', { description: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  const validHeroPreview =
    heroImage.startsWith('https://') || heroImage.startsWith('http://');

  return (
    <PermissionGuard permission="MARKETING_MANAGE">
      <div className="space-y-6 max-w-4xl">
        <AdminPageHeader
          title="Launch Seasonal Campaign"
          subtitle="Configure homepage campaign showcase, featured products, and linked collections"
          breadcrumbs={[
            { label: 'Operations Cockpit', href: '/admin' },
            { label: 'Marketing & Promos', href: '/admin/marketing' },
            { label: 'Sales Campaigns', href: '/admin/marketing/campaigns' },
            { label: 'Launch Campaign' },
          ]}
          actions={
            <Link
              href="/admin/marketing/campaigns"
              className="inline-flex items-center gap-2 px-3 py-1.5 border border-[#E8E5DF] text-[#141413] bg-white hover:bg-[#F4F1EA] text-xs font-medium rounded-xs transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#9E8975]" />
              <span>Back to Campaigns</span>
            </Link>
          }
        />

        {error && (
          <InlineAlert variant="error" title="Submission Error">
            {error}
          </InlineAlert>
        )}

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-white p-6 rounded-xs border border-[#E8E5DF] space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
              <Megaphone className="h-4 w-4 text-[#9E8975]" />
              <h3 className="font-serif text-sm font-semibold text-[#141413]">
                Campaign Identity &amp; Editorial Visuals
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Campaign Name *"
                value={name}
                onChange={handleNameChange}
                placeholder="e.g. Autumn Capsule 2026"
                required
              />
              <Input
                label="URL Slug *"
                value={slug}
                onChange={handleSlugChange}
                placeholder="autumn-capsule-2026"
                required
                className="font-mono text-xs"
              />
              <Input
                label="Eyebrow Subtitle"
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g. Autumn Campaign"
              />
              <Select
                label="Campaign Status"
                value={isActive ? 'ACTIVE' : 'INACTIVE'}
                onChange={(e) => setIsActive(e.target.value === 'ACTIVE')}
              >
                <option value="ACTIVE">Active (Shown on Homepage)</option>
                <option value="INACTIVE">Draft / Inactive</option>
              </Select>
            </div>

            <Textarea
              label="Campaign Description"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the seasonal aesthetic, fabrics, and highlights..."
            />

            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-9">
                <Input
                  label="Campaign Feature Image URL (HTTPS)"
                  value={heroImage}
                  onChange={(e) => setHeroImage(e.target.value)}
                  placeholder="https://images.unsplash.com/..."
                />
              </div>
              <div className="md:col-span-3 flex items-center justify-center h-20 border border-[#E8E5DF] bg-[#FAF8F5] overflow-hidden relative">
                {validHeroPreview ? (
                  <Image
                    src={heroImage}
                    alt="Campaign visual preview"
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
              <Input
                label="CTA Button Label"
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
                placeholder="Explore Campaign"
              />
              <Input
                label="CTA Destination Path"
                value={ctaHref}
                onChange={(e) => setCtaHref(e.target.value)}
                placeholder="/collections"
              />
              <Input
                label="Craft Highlight Title (Optional)"
                value={provenanceTitle}
                onChange={(e) => setProvenanceTitle(e.target.value)}
                placeholder="e.g. Handwoven Chanderi"
              />
              <Input
                label="Craft Highlight Note (Optional)"
                value={provenanceDesc}
                onChange={(e) => setProvenanceDesc(e.target.value)}
                placeholder="Optional provenance note..."
              />
            </div>
          </div>

          {/* Featured Products & Collections */}
          <div className="bg-white p-6 rounded-xs border border-[#E8E5DF] space-y-5">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
              <Sparkles className="h-4 w-4 text-[#9E8975]" />
              <h3 className="font-serif text-sm font-semibold text-[#141413]">
                Featured Products &amp; Collections Shown on Homepage
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#141413] mb-2">
                  Select Featured Products ({featuredProductIds.length})
                </p>
                <div className="border border-[#E8E5DF] max-h-56 overflow-y-auto divide-y divide-[#E8E5DF]">
                  {allProducts.map((p) => {
                    const checked = featuredProductIds.includes(p.id);
                    return (
                      <label
                        key={p.id}
                        className="flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-[#FAF8F5] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleFeaturedProduct(p.id)}
                          className="accent-[#141413]"
                        />
                        <span className="truncate flex-1 text-[#141413]">{p.name}</span>
                        <span className="font-mono text-[10px] text-[#706E6B]">
                          ₹{p.basePrice.toLocaleString('en-IN')}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#141413] mb-2">
                  Select Featured Collections ({featuredCollectionSlugs.length})
                </p>
                <div className="border border-[#E8E5DF] max-h-56 overflow-y-auto divide-y divide-[#E8E5DF]">
                  {allCollections.map((col) => {
                    const checked = featuredCollectionSlugs.includes(col.slug);
                    return (
                      <label
                        key={col.id}
                        className="flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-[#FAF8F5] cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleFeaturedCollection(col.slug)}
                          className="accent-[#141413]"
                        />
                        <span className="truncate flex-1 text-[#141413]">{col.title}</span>
                        <span className="font-mono text-[10px] text-[#706E6B]">
                          /{col.slug}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white p-6 rounded-xs border border-[#E8E5DF] space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-[#E8E5DF]">
              <Calendar className="h-4 w-4 text-[#9E8975]" />
              <h3 className="font-serif text-sm font-semibold text-[#141413]">
                Schedule
              </h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Start Date *"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
              <Input
                label="End Date (Optional)"
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                min={startDate}
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 p-4 bg-[#F4F1EA] rounded-xs border border-[#E8E5DF]">
            <Button
              variant="outline"
              type="button"
              onClick={() => router.push('/admin/marketing/campaigns')}
            >
              Cancel
            </Button>
            <Button variant="primary" type="submit" disabled={isSubmitting} className="gap-2">
              <Save className="h-3.5 w-3.5" />
              <span>{isSubmitting ? 'Saving...' : 'Launch Campaign'}</span>
            </Button>
          </div>
        </form>
      </div>
    </PermissionGuard>
  );
}
