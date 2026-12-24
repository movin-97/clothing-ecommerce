'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Plus, Search, Tag, X, Check, Loader2 } from 'lucide-react';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { toast } from '@/components/shared';

export interface PlacementTagRecord {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
}

interface PlacementTagSelectorProps {
  selectedTags: string[];
  onChange: (nextTags: string[]) => void;
}

function slugifyTag(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function PlacementTagSelector({
  selectedTags,
  onChange,
}: PlacementTagSelectorProps) {
  const [availableTags, setAvailableTags] = useState<PlacementTagRecord[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Inline create form state
  const [showCreateForm, setShowCreateForm] = useState<boolean>(false);
  const [nameInput, setNameInput] = useState<string>('');
  const [slugInput, setSlugInput] = useState<string>('');
  const [slugTouched, setSlugTouched] = useState<boolean>(false);
  const [descriptionInput, setDescriptionInput] = useState<string>('');
  const [isActiveInput, setIsActiveInput] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);

  const loadTags = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      setLoadError('Database client unavailable.');
      setIsLoading(false);
      return;
    }
    try {
      const { data, error } = await supabase
        .from('placement_tags')
        .select('id, name, slug, description, is_active')
        .order('name', { ascending: true });

      if (error) {
        setLoadError('Unable to load placement tags.');
        return;
      }

      const mapped: PlacementTagRecord[] = (data ?? []).map((row) => ({
        id: String(row.id),
        name: String(row.name),
        slug: String(row.slug),
        description: typeof row.description === 'string' ? row.description : null,
        isActive: Boolean(row.is_active),
      }));
      setAvailableTags(mapped);
    } catch {
      setLoadError('Network error loading placement tags.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const supabase = getSupabaseBrowserClient();
    if (!supabase) {
      queueMicrotask(() => {
        if (!active) return;
        setLoadError('Database client unavailable.');
        setIsLoading(false);
      });
      return () => {
        active = false;
      };
    }

    supabase
      .from('placement_tags')
      .select('id, name, slug, description, is_active')
      .order('name', { ascending: true })
      .then(({ data, error }) => {
        if (!active) return;
        if (error) {
          setLoadError('Unable to load placement tags.');
          setIsLoading(false);
          return;
        }
        setAvailableTags(
          (data ?? []).map((row) => ({
            id: String(row.id),
            name: String(row.name),
            slug: String(row.slug),
            description: typeof row.description === 'string' ? row.description : null,
            isActive: Boolean(row.is_active),
          }))
        );
        setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const normalizedSelected = useMemo(
    () => selectedTags.map((t) => t.trim().toLowerCase()).filter(Boolean),
    [selectedTags]
  );

  const toggleTag = (slug: string) => {
    const clean = slug.trim().toLowerCase();
    if (!clean) return;
    if (normalizedSelected.includes(clean)) {
      onChange(selectedTags.filter((t) => t.trim().toLowerCase() !== clean));
    } else {
      onChange([...selectedTags, clean]);
    }
  };

  const removeTag = (slug: string) => {
    const clean = slug.trim().toLowerCase();
    onChange(selectedTags.filter((t) => t.trim().toLowerCase() !== clean));
  };

  const activeTags = useMemo(
    () => availableTags.filter((t) => t.isActive),
    [availableTags]
  );

  const filteredActiveTags = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeTags;
    return activeTags.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q)
    );
  }, [activeTags, searchQuery]);

  const tagLabelBySlug = useMemo(() => {
    const map = new Map<string, string>();
    for (const tag of availableTags) {
      map.set(tag.slug.toLowerCase(), tag.name);
    }
    return map;
  }, [availableTags]);

  const handleNameChange = (value: string) => {
    setNameInput(value);
    setFormError(null);
    if (!slugTouched) {
      setSlugInput(slugifyTag(value));
    }
  };

  const resetCreateForm = () => {
    setNameInput('');
    setSlugInput('');
    setSlugTouched(false);
    setDescriptionInput('');
    setIsActiveInput(true);
    setFormError(null);
    setShowCreateForm(false);
  };

  const handleCreateTag = async () => {
    const cleanName = nameInput.trim();
    const cleanSlug = slugifyTag(slugInput || cleanName);

    if (!cleanName) {
      setFormError('Tag name is required.');
      return;
    }
    if (!cleanSlug) {
      setFormError('Please provide a valid tag slug (letters, numbers, hyphens).');
      return;
    }

    const duplicate = availableTags.find(
      (t) =>
        t.name.trim().toLowerCase() === cleanName.toLowerCase() ||
        t.slug.trim().toLowerCase() === cleanSlug.toLowerCase()
    );
    if (duplicate) {
      setFormError(`A tag named "${duplicate.name}" (${duplicate.slug}) already exists.`);
      return;
    }

    setIsSaving(true);
    setFormError(null);

    try {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        setFormError('Database client unavailable.');
        return;
      }

      const { data: userRes } = await supabase.auth.getUser();
      const { data, error } = await supabase
        .from('placement_tags')
        .insert({
          name: cleanName,
          slug: cleanSlug,
          description: descriptionInput.trim() || null,
          is_active: isActiveInput,
          created_by: userRes.user?.id ?? null,
        })
        .select('id, name, slug, description, is_active')
        .single();

      if (error) {
        if (error.code === '23505') {
          setFormError('A tag with this name or slug already exists.');
        } else if (error.code === '42501') {
          setFormError('You do not have permission to create placement tags.');
        } else {
          setFormError(error.message || 'Unable to create tag.');
        }
        return;
      }

      const created: PlacementTagRecord = {
        id: String(data.id),
        name: String(data.name),
        slug: String(data.slug),
        description: typeof data.description === 'string' ? data.description : null,
        isActive: Boolean(data.is_active),
      };

      setAvailableTags((prev) =>
        [...prev, created].sort((a, b) => a.name.localeCompare(b.name))
      );

      // Automatically select newly created active tag for this product
      if (created.isActive && !normalizedSelected.includes(created.slug.toLowerCase())) {
        onChange([...selectedTags, created.slug]);
      }

      toast.success('Placement tag created', {
        description: created.isActive
          ? `"${created.name}" has been saved and selected.`
          : `"${created.name}" has been saved as inactive.`,
      });
      resetCreateForm();
    } catch {
      setFormError('Unexpected error while saving placement tag.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-wider text-[#141413]">
          <Tag className="h-3.5 w-3.5 text-[#9E8975]" />
          <span>Placement Tags</span>
        </label>

        <button
          type="button"
          onClick={() => setShowCreateForm((v) => !v)}
          className="inline-flex items-center gap-1 border border-[#141413] bg-white px-2.5 py-1 text-[10px] font-medium uppercase tracking-wider text-[#141413] hover:bg-[#141413] hover:text-white transition cursor-pointer"
        >
          <Plus className="h-3 w-3" />
          <span>{showCreateForm ? 'Close' : 'Create New Tag'}</span>
        </button>
      </div>

      {/* Currently Selected Tags */}
      {selectedTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 p-2 bg-[#FBFBF9] border border-[#E8E5DF]">
          {selectedTags.map((slug) => {
            const label = tagLabelBySlug.get(slug.toLowerCase()) || slug;
            return (
              <span
                key={slug}
                className="inline-flex items-center gap-1.5 bg-[#141413] text-white px-2 py-1 text-[10px] font-medium"
              >
                <span>{label}</span>
                <button
                  type="button"
                  onClick={() => removeTag(slug)}
                  aria-label={`Remove tag ${label}`}
                  className="hover:text-[#F4F1EA] cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            );
          })}
        </div>
      )}

      {/* Inline Create New Tag Panel */}
      {showCreateForm && (
        <div className="border border-[#9E8975]/60 bg-[#FBFBF9] p-3.5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] font-medium uppercase tracking-wider text-[#706E6B] mb-1">
                Tag Name *
              </label>
              <input
                type="text"
                value={nameInput}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. New Arrival"
                className="w-full text-xs border border-[#E8E5DF] bg-white px-2.5 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-medium uppercase tracking-wider text-[#706E6B] mb-1">
                Tag Slug
              </label>
              <input
                type="text"
                value={slugInput}
                onChange={(e) => {
                  setSlugTouched(true);
                  setSlugInput(slugifyTag(e.target.value));
                  setFormError(null);
                }}
                placeholder="auto-generated"
                className="w-full text-xs font-mono border border-[#E8E5DF] bg-white px-2.5 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-medium uppercase tracking-wider text-[#706E6B] mb-1">
              Description (Optional)
            </label>
            <input
              type="text"
              value={descriptionInput}
              onChange={(e) => setDescriptionInput(e.target.value)}
              placeholder="Optional note about where this tag is used"
              className="w-full text-xs border border-[#E8E5DF] bg-white px-2.5 py-2 text-[#141413] focus:border-[#141413] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-[#141413] cursor-pointer">
              <input
                type="checkbox"
                checked={isActiveInput}
                onChange={(e) => setIsActiveInput(e.target.checked)}
                className="accent-[#141413]"
              />
              <span>Active (available for selection)</span>
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={resetCreateForm}
                disabled={isSaving}
                className="px-3 py-1.5 text-[11px] border border-[#E8E5DF] bg-white text-[#706E6B] hover:text-[#141413] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateTag}
                disabled={isSaving}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium bg-[#141413] text-white hover:bg-[#5A1E2B] disabled:opacity-50 transition cursor-pointer"
              >
                {isSaving && <Loader2 className="h-3 w-3 animate-spin" />}
                <span>{isSaving ? 'Saving...' : 'Save Tag'}</span>
              </button>
            </div>
          </div>

          {formError && (
            <p className="text-[11px] text-rose-700 font-medium">{formError}</p>
          )}
        </div>
      )}

      {/* Search (when more than 6 tags exist) */}
      {activeTags.length > 6 && (
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#706E6B]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter placement tags..."
            className="w-full text-xs border border-[#E8E5DF] bg-white pl-8 pr-3 py-1.5 focus:border-[#141413] focus:outline-none"
          />
        </div>
      )}

      {/* Available Tags List */}
      {isLoading ? (
        <div className="flex items-center gap-2 text-xs text-[#706E6B] py-2">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          <span>Loading placement tags...</span>
        </div>
      ) : loadError ? (
        <div className="flex items-center justify-between gap-2 text-xs text-rose-700 border border-rose-200 bg-rose-50 px-3 py-2">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={loadTags}
            className="underline font-medium cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : activeTags.length === 0 ? (
        <p className="text-[11px] text-[#706E6B] border border-dashed border-[#E8E5DF] bg-[#FBFBF9] px-3 py-2.5">
          No placement tags created yet. Click <strong>Create New Tag</strong> to add one.
        </p>
      ) : filteredActiveTags.length === 0 ? (
        <p className="text-[11px] text-[#706E6B] py-1">No matching tags found.</p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          {filteredActiveTags.map((tag) => {
            const isSelected = normalizedSelected.includes(tag.slug.toLowerCase());
            return (
              <button
                key={tag.id}
                type="button"
                onClick={() => toggleTag(tag.slug)}
                title={tag.description || tag.slug}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] border transition cursor-pointer ${
                  isSelected
                    ? 'bg-[#141413] text-white border-[#141413]'
                    : 'bg-white text-[#141413] border-[#E8E5DF] hover:border-[#141413]'
                }`}
              >
                {isSelected && <Check className="h-3 w-3" />}
                <span>{tag.name}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
