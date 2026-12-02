import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Breadcrumb } from '@/components/shared';
import { fetchPublishedCmsPageServer } from '../services/cms-server-service';
import type { CmsPageSlug } from '../services/cms-page-model';

interface CmsPageRendererProps {
  slug: CmsPageSlug;
  breadcrumbLabel: string;
  children?: React.ReactNode;
}

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const tokenPattern = /(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/g;
  return text.split(tokenPattern).map((token, index) => {
    if (token.startsWith('**') && token.endsWith('**')) {
      return <strong key={index} className="font-medium text-[#141413]">{token.slice(2, -2)}</strong>;
    }

    const linkMatch = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (!linkMatch) return <React.Fragment key={index}>{token}</React.Fragment>;

    const [, label, href] = linkMatch;
    const isInternal = href.startsWith('/') && !href.startsWith('//');
    const isExternal = href.startsWith('https://') || href.startsWith('mailto:') || href.startsWith('tel:');
    if (!isInternal && !isExternal) return <React.Fragment key={index}>{label}</React.Fragment>;

    const className = 'underline underline-offset-2 text-[#141413] hover:text-[#9E8975] focus-visible:outline-2 focus-visible:outline-offset-2';
    return isInternal ? (
      <Link key={index} href={href} className={className}>{label}</Link>
    ) : (
      <a key={index} href={href} className={className}>
        {label}
      </a>
    );
  });
}

function renderMarkdown(markdown: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let unorderedItems: string[] = [];
  let orderedItems: string[] = [];

  const flushLists = (key: string) => {
    if (unorderedItems.length) {
      nodes.push(
        <ul key={`${key}-ul`} className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#55534E]">
          {unorderedItems.map((item, index) => <li key={index}>{renderInlineMarkdown(item)}</li>)}
        </ul>
      );
      unorderedItems = [];
    }
    if (orderedItems.length) {
      nodes.push(
        <ol key={`${key}-ol`} className="list-decimal space-y-2 pl-5 text-sm leading-relaxed text-[#55534E]">
          {orderedItems.map((item, index) => <li key={index}>{renderInlineMarkdown(item)}</li>)}
        </ol>
      );
      orderedItems = [];
    }
  };

  markdown.split(/\r?\n/).forEach((rawLine, index) => {
    const line = rawLine.trim();
    if (!line) {
      flushLists(`blank-${index}`);
      return;
    }

    const headingThree = line.match(/^###\s+(.+)$/);
    const headingTwo = line.match(/^##\s+(.+)$/);
    if (headingTwo || headingThree) {
      flushLists(`heading-${index}`);
      if (headingThree) {
        nodes.push(
          <h3 key={`h3-${index}`} className="pt-2 text-base font-medium text-[#141413]">
            {renderInlineMarkdown(headingThree[1])}
          </h3>
        );
      } else if (headingTwo) {
        nodes.push(
          <h2 key={`h2-${index}`} className="pt-5 font-serif text-xl font-normal text-[#141413] sm:text-2xl">
            {renderInlineMarkdown(headingTwo[1])}
          </h2>
        );
      }
      return;
    }

    if (line.startsWith('- ')) {
      if (orderedItems.length) flushLists(`mixed-${index}`);
      unorderedItems.push(line.slice(2));
      return;
    }
    if (/^\d+\.\s+/.test(line)) {
      if (unorderedItems.length) flushLists(`mixed-${index}`);
      orderedItems.push(line.replace(/^\d+\.\s+/, ''));
      return;
    }

    flushLists(`paragraph-${index}`);
    nodes.push(
      <p key={`p-${index}`} className="text-sm leading-relaxed text-[#55534E]">
        {renderInlineMarkdown(line)}
      </p>
    );
  });

  flushLists('end');
  return nodes;
}

export async function CmsPageRenderer({ slug, breadcrumbLabel, children }: CmsPageRendererProps) {
  const page = await fetchPublishedCmsPageServer(slug);
  if (!page) notFound();

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || 'https://elavinfashionhub.com';
  const breadcrumbSchema = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: new URL('/', siteUrl).toString() },
      { '@type': 'ListItem', position: 2, name: page.title, item: new URL(`/${slug}`, siteUrl).toString() },
    ],
  };

  return (
    <div className="min-h-screen bg-[#FBFBF9] py-8 sm:py-12">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema).replace(/</g, '\\u003c') }}
      />
      <div className="mx-auto max-w-4xl space-y-8 px-4 sm:px-6 lg:px-8">
        <Breadcrumb
          items={[
            { label: 'Home', href: '/' },
            { label: breadcrumbLabel },
          ]}
          className="mb-8"
        />

        <header className="border-b border-[#E8E5DF] pb-8">
          {page.eyebrow && (
            <span className="text-[10px] font-medium tracking-[0.22em] uppercase text-[#9E8975]">
              {page.eyebrow}
            </span>
          )}
          <h1 className="mt-2 font-serif text-3xl font-normal tracking-tight text-[#141413] sm:text-4xl lg:text-5xl">
            {page.title}
          </h1>
          {page.description && (
            <p className="mt-3 text-sm font-light leading-relaxed text-[#706E6B]">
              {page.description}
            </p>
          )}
        </header>

        {page.contentMarkdown && (
          <article className="space-y-4 font-light">
            {renderMarkdown(page.contentMarkdown)}
          </article>
        )}

        {children}
      </div>
    </div>
  );
}
