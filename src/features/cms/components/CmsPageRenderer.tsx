'use client';

import React, { useEffect, useState } from 'react';
import { Breadcrumb } from '@/components/shared';
import {
  DEFAULT_CMS_PAGES,
  fetchPublishedCmsPage,
  type CmsPageRecord,
  type CmsPageSlug,
} from '../services/cms-service';

interface CmsPageRendererProps {
  slug: CmsPageSlug;
  breadcrumbLabel: string;
  children?: React.ReactNode;
}

function renderFormattedContent(markdown: string): React.ReactNode[] {
  const lines = markdown.split(/\r?\n/);
  const nodes: React.ReactNode[] = [];
  let listItems: string[] = [];
  let orderedItems: string[] = [];

  const flushLists = (keyPrefix: string) => {
    if (listItems.length > 0) {
      nodes.push(
        <ul key={`${keyPrefix}-ul`} className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-[#55534E]">
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInlineBold(item)}</li>
          ))}
        </ul>
      );
      listItems = [];
    }
    if (orderedItems.length > 0) {
      nodes.push(
        <ol key={`${keyPrefix}-ol`} className="list-decimal pl-5 space-y-1.5 text-xs sm:text-sm text-[#55534E]">
          {orderedItems.map((item, idx) => (
            <li key={idx}>{renderInlineBold(item)}</li>
          ))}
        </ol>
      );
      orderedItems = [];
    }
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushLists(`line-${index}`);
      return;
    }

    if (line.startsWith('## ')) {
      flushLists(`h2-${index}`);
      nodes.push(
        <h2 key={`h2-${index}`} className="font-serif text-xl sm:text-2xl font-normal text-[#141413] pt-4">
          {line.slice(3)}
        </h2>
      );
    } else if (line.startsWith('- ')) {
      if (orderedItems.length > 0) flushLists(`mix-${index}`);
      listItems.push(line.slice(2));
    } else if (/^\d+\.\s+/.test(line)) {
      if (listItems.length > 0) flushLists(`mix-${index}`);
      orderedItems.push(line.replace(/^\d+\.\s+/, ''));
    } else {
      flushLists(`p-${index}`);
      nodes.push(
        <p key={`p-${index}`} className="text-xs sm:text-sm text-[#55534E] leading-relaxed">
          {renderInlineBold(line)}
        </p>
      );
    }
  });

  flushLists('end');
  return nodes;
}

function renderInlineBold(text: string): React.ReactNode {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-medium text-[#141413]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function CmsPageRenderer({ slug, breadcrumbLabel, children }: CmsPageRendererProps) {
  const [page, setPage] = useState<CmsPageRecord>(
    () =>
      DEFAULT_CMS_PAGES[slug] ?? {
        id: `default-${slug}`,
        slug,
        title: breadcrumbLabel,
        eyebrow: 'Information',
        description: '',
        contentMarkdown: '',
        heroImage: null,
        seoTitle: null,
        seoDescription: null,
        isPublished: true,
        updatedAt: new Date().toISOString(),
      }
  );

  useEffect(() => {
    let active = true;
    fetchPublishedCmsPage(slug)
      .then((res) => {
        if (active) setPage(res);
      })
      .catch(() => {
        // Keep authoritative default
      });
    return () => {
      active = false;
    };
  }, [slug]);

  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: breadcrumbLabel },
          ]}
          className="mb-8"
        />

        <header className="mb-10 border-b border-[#E8E5DF] pb-8">
          <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
            {page.eyebrow || 'Elavin Fashion Hub'}
          </span>
          <h1 className="mt-2 font-serif text-3xl sm:text-4xl lg:text-5xl font-normal tracking-tight text-[#141413]">
            {page.title}
          </h1>
          {page.description && (
            <p className="mt-3 text-xs sm:text-sm text-[#706E6B] font-light leading-relaxed">
              {page.description}
            </p>
          )}
        </header>

        {children}

        <div className="space-y-4 font-light">
          {renderFormattedContent(page.contentMarkdown)}
        </div>
      </div>
    </div>
  );
}
