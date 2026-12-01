'use client';

interface ProductPaginationProps {
  page: number;
  pageCount: number;
  totalCount: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
}

export function ProductPagination({ page, pageCount, totalCount, pageSize = 20, onPageChange }: ProductPaginationProps) {
  if (totalCount === 0) return null;
  const start = (page - 1) * pageSize + 1;
  const end = Math.min(page * pageSize, totalCount);
  const pages = Array.from({ length: pageCount }, (_, index) => index + 1)
    .filter((number) => number === 1 || number === pageCount || Math.abs(number - page) <= 1);
  let previous = 0;

  return (
    <nav aria-label="Product pages" className="mt-8 flex flex-col items-center gap-4 border-t border-[#E8E5DF] pt-5 sm:flex-row sm:justify-between">
      <p className="text-xs text-[#706E6B]">Showing <span className="font-medium text-[#141413]">{start}–{end}</span> of <span className="font-medium text-[#141413]">{totalCount}</span> products <span className="px-1" aria-hidden="true">·</span> Page {page} of {pageCount}</p>
      <div className="flex flex-wrap items-center justify-center gap-1">
        <button type="button" onClick={() => onPageChange(page - 1)} disabled={page <= 1} className="min-h-[44px] min-w-[44px] border border-[#E8E5DF] px-3 text-xs text-[#141413] disabled:cursor-not-allowed disabled:opacity-40" aria-label="Previous page">Previous</button>
        {pages.map((number) => {
          const gap = previous > 0 && number - previous > 1;
          previous = number;
          return <span key={number} className="contents">{gap && <span aria-hidden="true" className="px-1 text-[#706E6B]">…</span>}<button type="button" onClick={() => onPageChange(number)} aria-current={number === page ? 'page' : undefined} aria-label={`Page ${number}`} className={`min-h-[44px] min-w-[44px] border px-3 text-xs ${number === page ? 'border-[#141413] bg-[#141413] text-white' : 'border-[#E8E5DF] text-[#141413] hover:border-[#141413]'}`}>{number}</button></span>;
        })}
        <button type="button" onClick={() => onPageChange(page + 1)} disabled={page >= pageCount} className="min-h-[44px] min-w-[44px] border border-[#E8E5DF] px-3 text-xs text-[#141413] disabled:cursor-not-allowed disabled:opacity-40" aria-label="Next page">Next</button>
      </div>
    </nav>
  );
}
