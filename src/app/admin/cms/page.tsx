'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { Save, Eye, EyeOff, BookOpen, Ruler, Plus, Trash2 } from 'lucide-react';
import { AdminPageHeader, InlineAlert } from '@/components/admin';
import { Button, Input, Textarea, Spinner, toast } from '@/components/shared';
import { PermissionGuard } from '@/features/admin';
import {
  DEFAULT_CMS_PAGES,
  fetchAllCmsPagesAdmin,
  upsertCmsPageAdmin,
  type CmsPageRecord,
} from '@/features/cms';
import {
  fetchAllSizeGuidesAdmin,
  upsertSizeGuideAdmin,
  convertInchesToCmValue,
  type SizeGuideColumn,
  type SizeGuideRecord,
  type SizeGuideRow,
} from '@/features/size-guides';

type SelectedItemType =
  | { kind: 'cms'; slug: string }
  | { kind: 'size-guide'; slug: string };

export default function AdminCmsPagesManager() {
  const [pages, setPages] = useState<CmsPageRecord[]>([]);
  const [categoryGuides, setCategoryGuides] = useState<SizeGuideRecord[]>([]);
  const [migrationPending, setMigrationPending] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showPreview, setShowPreview] = useState(false);

  const [selected, setSelected] = useState<SelectedItemType>({
    kind: 'cms',
    slug: 'about',
  });

  // CMS Page Editor State
  const [title, setTitle] = useState('');
  const [eyebrow, setEyebrow] = useState('');
  const [description, setDescription] = useState('');
  const [contentMarkdown, setContentMarkdown] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [seoDescription, setSeoDescription] = useState('');
  const [isPublished, setIsPublished] = useState(true);

  // Common Category Size Guide Editor State
  const [sgId, setSgId] = useState<string | undefined>(undefined);
  const [sgTitle, setSgTitle] = useState('');
  const [sgDescription, setSgDescription] = useState('');
  const [sgCategorySlug, setSgCategorySlug] = useState<string | null>(null);
  const [sgColumns, setSgColumns] = useState<SizeGuideColumn[]>([]);
  const [sgRows, setSgRows] = useState<SizeGuideRow[]>([]);
  const [sgPublished, setSgPublished] = useState(true);
  const [newColName, setNewColName] = useState('');
  const [previewUnit, setPreviewUnit] = useState<'inches' | 'cm'>('inches');

  const selectCmsPage = useCallback((p: CmsPageRecord) => {
    setSelected({ kind: 'cms', slug: p.slug });
    setTitle(p.title);
    setEyebrow(p.eyebrow);
    setDescription(p.description);
    setContentMarkdown(p.contentMarkdown);
    setSeoTitle(p.seoTitle || '');
    setSeoDescription(p.seoDescription || '');
    setIsPublished(p.isPublished);
    setShowPreview(false);
  }, []);

  const selectSizeGuide = useCallback((g: SizeGuideRecord) => {
    setSelected({ kind: 'size-guide', slug: g.slug });
    setSgId(g.id);
    setSgTitle(g.title);
    setSgDescription(g.description);
    setSgCategorySlug(g.categorySlug);
    setSgColumns(g.columns.length > 0 ? g.columns : [{ key: 'size', label: 'Size' }]);
    setSgRows(g.rows);
    setSgPublished(g.isPublished);
    setShowPreview(false);
  }, []);

  const loadAll = useCallback(async () => {
    const [cmsRes, sgRes] = await Promise.all([
      fetchAllCmsPagesAdmin(),
      fetchAllSizeGuidesAdmin(),
    ]);
    const commonGuides = sgRes.guides.filter((g) => !g.productId);
    setPages(cmsRes.pages);
    setCategoryGuides(commonGuides);
    setMigrationPending(cmsRes.migrationPending || sgRes.migrationPending);
    return { pages: cmsRes.pages, commonGuides };
  }, []);

  useEffect(() => {
    let active = true;
    Promise.all([fetchAllCmsPagesAdmin(), fetchAllSizeGuidesAdmin()])
      .then(([cmsRes, sgRes]) => {
        if (!active) return;
        const commonGuides = sgRes.guides.filter((g) => !g.productId);
        setPages(cmsRes.pages);
        setCategoryGuides(commonGuides);
        setMigrationPending(cmsRes.migrationPending || sgRes.migrationPending);

        const wantsSizeGuides =
          typeof window !== 'undefined' &&
          new URLSearchParams(window.location.search).get('section') === 'size-guides';
        if (wantsSizeGuides && commonGuides.length > 0) {
          const kurtis =
            commonGuides.find((g) => g.slug === 'kurtis-standard-guide') || commonGuides[0];
          selectSizeGuide(kurtis);
        } else if (cmsRes.pages.length > 0) {
          const match = cmsRes.pages.find((p) => p.slug === 'about') || cmsRes.pages[0];
          selectCmsPage(match);
        }
      })
      .catch((err) => {
        if (active) {
          toast.error(err instanceof Error ? err.message : 'Unable to load content pages');
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectCmsPage, selectSizeGuide]);

  const handleSaveCms = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selected.kind !== 'cms') return;
    setIsSaving(true);
    try {
      const saved = await upsertCmsPageAdmin({
        slug: selected.slug,
        title,
        eyebrow,
        description,
        contentMarkdown,
        seoTitle,
        seoDescription,
        isPublished,
      });
      toast.success(`Saved "/${saved.slug}" content page`);
      await loadAll();
      selectCmsPage(saved);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save content page');
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddSgColumn = () => {
    const label = newColName.trim();
    if (!label) return;
    const baseKey = label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_|_$/g, '') || 'col';
    let key = baseKey;
    let i = 2;
    while (sgColumns.some((c) => c.key === key)) {
      key = `${baseKey}_${i++}`;
    }
    setSgColumns((prev) => [...prev, { key, label }]);
    setSgRows((prev) =>
      prev.map((r) => ({
        ...r,
        inches: { ...r.inches, [key]: '' },
        cm: { ...r.cm, [key]: '' },
      }))
    );
    setNewColName('');
  };

  const handleRenameSgColumn = (key: string, label: string) => {
    setSgColumns((prev) => prev.map((c) => (c.key === key ? { ...c, label } : c)));
  };

  const handleRemoveSgColumn = (key: string) => {
    if (sgColumns.length <= 1) return;
    setSgColumns((prev) => prev.filter((c) => c.key !== key));
  };

  const handleAddSgRow = () => {
    const emptyIn: Record<string, string> = {};
    const emptyCm: Record<string, string> = {};
    sgColumns.forEach((c) => {
      emptyIn[c.key] = '';
      emptyCm[c.key] = '';
    });
    setSgRows((prev) => [
      ...prev,
      { size: `Size ${prev.length + 1}`, inches: emptyIn, cm: emptyCm },
    ]);
  };

  const handleRemoveSgRow = (idx: number) => {
    if (sgRows.length <= 1) return;
    setSgRows((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSgCellChange = (idx: number, colKey: string, val: string) => {
    setSgRows((prev) =>
      prev.map((r, i) => {
        if (i !== idx) return r;
        const isSizeCol = colKey.toLowerCase() === 'size';
        const cmVal = isSizeCol ? val : convertInchesToCmValue(val);
        return {
          ...r,
          size: isSizeCol ? val : r.size,
          inches: { ...r.inches, [colKey]: val },
          cm: { ...r.cm, [colKey]: cmVal },
        };
      })
    );
  };

  const handleSaveSizeGuide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (selected.kind !== 'size-guide') return;
    setIsSaving(true);
    try {
      const saved = await upsertSizeGuideAdmin({
        id: sgId,
        slug: selected.slug,
        title: sgTitle,
        description: sgDescription,
        categorySlug: sgCategorySlug,
        columns: sgColumns.filter((c) => c.label.trim().length > 0),
        rows: sgRows,
        defaultUnit: 'inches',
        isPublished: sgPublished,
      });
      toast.success(`Saved "${saved.title}"`);
      await loadAll();
      selectSizeGuide(saved);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save Size Guide');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <PermissionGuard permission="CMS_EDIT">
      <div className="space-y-6">
        <AdminPageHeader
          title="Content Pages & Size Guides"
          subtitle="Manage About Us, Our Story, Shipping & Delivery, Return & Exchange Policy, Terms, Privacy Policy, and common Category Size Guides."
          breadcrumbs={[
            { label: 'Admin', href: '/admin' },
            { label: 'Marketing & Promos', href: '/admin/marketing' },
            { label: 'Content Pages' },
          ]}
          actions={
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowPreview((p) => !p)}
            >
              {showPreview ? 'Edit' : 'Preview'}
            </Button>
          }
        />

        {migrationPending && (
          <InlineAlert variant="warning" title="Database Migration Pending">
            Please ensure Supabase migrations are applied before saving custom changes.
          </InlineAlert>
        )}

        {isLoading ? (
          <div className="p-12 bg-white border border-[#E8E5DF] text-center">
            <Spinner size="md" className="mx-auto" />
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left Sidebar: Content Pages + Common Size Guides */}
            <aside className="lg:col-span-4 space-y-6">
              <div className="space-y-2">
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#706E6B] block">
                  Public Content Pages
                </span>
                {pages.map((p) => (
                  <div
                    key={p.slug}
                    onClick={() => selectCmsPage(p)}
                    className={`p-3.5 border cursor-pointer transition-colors ${selected.kind === 'cms' && selected.slug === p.slug
                      ? 'border-[#141413] bg-[#F4F1EA]'
                      : 'border-[#E8E5DF] bg-white hover:border-[#9E8975]'
                      }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-xs text-[#141413] flex items-center gap-1.5">
                        <BookOpen className="h-3.5 w-3.5 text-[#9E8975]" />
                        {p.title}
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 uppercase tracking-wider font-medium ${p.isPublished
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-amber-50 text-amber-800'
                          }`}
                      >
                        {p.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    <p className="text-[11px] font-mono text-[#706E6B] mt-1">/{p.slug}</p>
                  </div>
                ))}
              </div>

              <div className="space-y-2 pt-2 border-t border-[#E8E5DF]">
                <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#706E6B] block">
                  Size Guides (Category Defaults)
                </span>
                {categoryGuides.map((g) => (
                  <div
                    key={g.slug}
                    onClick={() => selectSizeGuide(g)}
                    className={`p-3.5 border cursor-pointer transition-colors ${selected.kind === 'size-guide' && selected.slug === g.slug
                      ? 'border-[#141413] bg-[#F4F1EA]'
                      : 'border-[#E8E5DF] bg-white hover:border-[#9E8975]'
                      }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-xs text-[#141413] flex items-center gap-1.5">
                        <Ruler className="h-3.5 w-3.5 text-[#9E8975]" />
                        {g.title}
                      </span>
                      <span
                        className={`text-[10px] px-2 py-0.5 uppercase tracking-wider font-medium ${g.isPublished
                          ? 'bg-emerald-50 text-emerald-800'
                          : 'bg-amber-50 text-amber-800'
                          }`}
                      >
                        {g.isPublished ? 'Published' : 'Draft'}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#706E6B] mt-1">
                      Category: {g.categorySlug === 'kurti-sets' ? 'Kurta Sets' : 'Kurtis'}
                    </p>
                  </div>
                ))}
              </div>
            </aside>

            {/* Right Editor / Preview Panel */}
            <div className="lg:col-span-8 bg-white border border-[#E8E5DF] p-6">
              {selected.kind === 'cms' ? (
                showPreview ? (
                  <div className="space-y-4">
                    <span className="text-[10px] uppercase tracking-[0.2em] text-[#9E8975] font-medium">
                      {eyebrow}
                    </span>
                    <h2 className="font-serif text-3xl text-[#141413]">{title}</h2>
                    <p className="text-xs sm:text-sm text-[#706E6B] border-b border-[#E8E5DF] pb-4">
                      {description}
                    </p>
                    <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-[#141413] leading-relaxed">
                      {contentMarkdown}
                    </pre>
                  </div>
                ) : (
                  <form onSubmit={handleSaveCms} className="space-y-4">
                    {['size-guide', 'shipping', 'returns', 'garment-care', 'about', 'privacy', 'terms'].includes(selected.slug) && (
                      <div className="flex flex-col gap-2 border-b border-[#E8E5DF] pb-4 sm:flex-row sm:items-center sm:justify-between">
                        <p className="text-xs leading-relaxed text-[#706E6B]">
                          Load the reviewed page copy into this editor. It is not saved or published until you submit this form.
                        </p>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            const template = DEFAULT_CMS_PAGES[selected.slug];
                            if (!template) return;
                            setTitle(template.title);
                            setEyebrow(template.eyebrow);
                            setDescription(template.description);
                            setContentMarkdown(template.contentMarkdown);
                            setSeoTitle(template.seoTitle || '');
                            setSeoDescription(template.seoDescription || '');
                            setShowPreview(false);
                          }}
                        >
                          Load reviewed copy
                        </Button>
                      </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Input
                        label="Page Title"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
                        required
                      />
                      <Input
                        label="Eyebrow Label"
                        value={eyebrow}
                        onChange={(e) => setEyebrow(e.target.value)}
                      />
                    </div>

                    <Textarea
                      label="Page Summary / Description"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      rows={2}
                    />

                    <Textarea
                      label="Page Body Content (Markdown headings, lists, bold text and links)"
                      value={contentMarkdown}
                      onChange={(e) => setContentMarkdown(e.target.value)}
                      rows={12}
                      required
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#E8E5DF]">
                      <Input
                        label="SEO Title"
                        value={seoTitle}
                        onChange={(e) => setSeoTitle(e.target.value)}
                      />
                      <Input
                        label="SEO Description"
                        value={seoDescription}
                        onChange={(e) => setSeoDescription(e.target.value)}
                      />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[#E8E5DF]">
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-[#141413] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={isPublished}
                          onChange={(e) => setIsPublished(e.target.checked)}
                          className="h-4 w-4 accent-[#141413]"
                        />
                        {isPublished ? (
                          <span className="inline-flex items-center gap-1 text-emerald-800">
                            <Eye className="h-3.5 w-3.5" /> Published on Storefront
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[#706E6B]">
                            <EyeOff className="h-3.5 w-3.5" /> Unpublished Draft
                          </span>
                        )}
                      </label>

                      <Button
                        type="submit"
                        variant="primary"
                        size="md"
                        isLoading={isSaving}
                        loadingText="Saving..."
                        leftIcon={<Save className="h-4 w-4" />}
                      >
                        Save Content Page
                      </Button>
                    </div>
                  </form>
                )
              ) : showPreview ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between border-b border-[#E8E5DF] pb-3">
                    <div>
                      <h2 className="font-serif text-xl text-[#141413]">{sgTitle}</h2>
                      <p className="text-xs text-[#706E6B] mt-1">{sgDescription}</p>
                    </div>
                    <div className="flex border border-[#E8E5DF]">
                      <button
                        type="button"
                        onClick={() => setPreviewUnit('inches')}
                        className={`px-3 py-1 text-xs cursor-pointer ${previewUnit === 'inches' ? 'bg-[#141413] text-white' : 'bg-white text-[#55534E]'
                          }`}
                      >
                        Inches
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewUnit('cm')}
                        className={`px-3 py-1 text-xs cursor-pointer ${previewUnit === 'cm' ? 'bg-[#141413] text-white' : 'bg-white text-[#55534E]'
                          }`}
                      >
                        CM (1 in = 2.54 cm)
                      </button>
                    </div>
                  </div>
                  <div className="overflow-x-auto border border-[#E8E5DF]">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead className="bg-[#F4F1EA] border-b border-[#E8E5DF]">
                        <tr>
                          {sgColumns.map((c) => (
                            <th key={c.key} className="py-2.5 px-3 font-semibold whitespace-nowrap">
                              {c.label}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8E5DF]">
                        {sgRows.map((r, i) => (
                          <tr key={i}>
                            {sgColumns.map((c) => {
                              const raw =
                                c.key.toLowerCase() === 'size' && !r.inches[c.key]
                                  ? r.size
                                  : r.inches[c.key] || '';
                              const val =
                                previewUnit === 'cm' && c.key.toLowerCase() !== 'size'
                                  ? convertInchesToCmValue(raw)
                                  : raw;
                              return (
                                <td key={c.key} className="py-2 px-3 tabular-nums whitespace-nowrap">
                                  {val || '—'}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSaveSizeGuide} className="space-y-5">
                  <Input
                    label="Size Guide Title"
                    value={sgTitle}
                    onChange={(e) => setSgTitle(e.target.value)}
                    required
                  />
                  <Textarea
                    label="Description"
                    value={sgDescription}
                    onChange={(e) => setSgDescription(e.target.value)}
                    rows={2}
                  />

                  {/* Columns */}
                  <div className="space-y-2 border-t border-[#E8E5DF] pt-4">
                    <span className="text-[11px] font-medium uppercase tracking-wider text-[#141413] block">
                      Measurement Columns (Canonical unit: Inches; CM auto-converted via 1 in = 2.54 cm)
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {sgColumns.map((col) => (
                        <div
                          key={col.key}
                          className="inline-flex items-center gap-1 px-2 py-1 bg-[#F4F1EA] border border-[#E8E5DF]"
                        >
                          <input
                            type="text"
                            value={col.label}
                            onChange={(e) => handleRenameSgColumn(col.key, e.target.value)}
                            className="w-24 bg-transparent text-xs font-medium text-[#141413] focus:outline-none"
                          />
                          {sgColumns.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveSgColumn(col.key)}
                              className="text-rose-700 hover:text-rose-900 cursor-pointer px-1"
                            >
                              ×
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="flex gap-2 max-w-sm">
                      <input
                        type="text"
                        value={newColName}
                        onChange={(e) => setNewColName(e.target.value)}
                        placeholder="Add column (e.g. Sleeve Length)"
                        className="flex-1 h-9 px-3 border border-[#E8E5DF] text-xs"
                      />
                      <Button type="button" variant="outline" size="sm" onClick={handleAddSgColumn}>
                        Add Column
                      </Button>
                    </div>
                  </div>

                  {/* Rows */}
                  <div className="space-y-2 border-t border-[#E8E5DF] pt-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-medium uppercase tracking-wider text-[#141413]">
                        Measurement Rows (Inches)
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleAddSgRow}
                        leftIcon={<Plus className="h-3.5 w-3.5" />}
                      >
                        Add Row
                      </Button>
                    </div>
                    <div className="overflow-x-auto border border-[#E8E5DF]">
                      <table className="w-full text-left text-xs border-collapse">
                        <thead className="bg-[#FAF8F5] border-b border-[#E8E5DF]">
                          <tr>
                            {sgColumns.map((c) => (
                              <th key={c.key} className="py-2 px-2.5 whitespace-nowrap">
                                {c.label}
                              </th>
                            ))}
                            <th className="py-2 px-2"></th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E8E5DF]">
                          {sgRows.map((r, idx) => (
                            <tr key={idx}>
                              {sgColumns.map((c) => {
                                const val =
                                  c.key.toLowerCase() === 'size' && !r.inches[c.key]
                                    ? r.size
                                    : r.inches[c.key] ?? '';
                                return (
                                  <td key={c.key} className="py-1.5 px-2">
                                    <input
                                      type="text"
                                      value={val}
                                      onChange={(e) =>
                                        handleSgCellChange(idx, c.key, e.target.value)
                                      }
                                      className="w-20 h-8 px-2 border border-[#E8E5DF] text-xs tabular-nums"
                                    />
                                  </td>
                                );
                              })}
                              <td className="py-1.5 px-2 text-right">
                                {sgRows.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveSgRow(idx)}
                                    className="text-rose-700 hover:text-rose-900 p-1 cursor-pointer"
                                    aria-label="Remove row"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-[#E8E5DF]">
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-[#141413] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={sgPublished}
                        onChange={(e) => setSgPublished(e.target.checked)}
                        className="h-4 w-4 accent-[#141413]"
                      />
                      {sgPublished ? (
                        <span className="inline-flex items-center gap-1 text-emerald-800">
                          <Eye className="h-3.5 w-3.5" /> Published on Storefront
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#706E6B]">
                          <EyeOff className="h-3.5 w-3.5" /> Draft (Hidden)
                        </span>
                      )}
                    </label>

                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      isLoading={isSaving}
                      loadingText="Saving..."
                      leftIcon={<Save className="h-4 w-4" />}
                    >
                      Save Size Guide
                    </Button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}
      </div>
    </PermissionGuard>
  );
}
