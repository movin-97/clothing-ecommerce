export interface PaginationState {
  page: number;
  pageSize: number;
  totalPages: number;
  displayTotalPages: number;
  canGoPrevious: boolean;
  canGoNext: boolean;
}

export function derivePaginationState(
  currentPage: number,
  totalCount: number,
  pageSize: number
): PaginationState {
  const normalizedPageSize = Math.floor(pageSize);
  const safePageSize = Number.isFinite(pageSize) && normalizedPageSize > 0 ? normalizedPageSize : 10;
  const safeTotalCount = Number.isFinite(totalCount) ? Math.max(0, Math.floor(totalCount)) : 0;
  const totalPages = Math.ceil(safeTotalCount / safePageSize);
  const page = totalPages === 0
    ? 1
    : Math.min(Math.max(Number.isFinite(currentPage) ? Math.floor(currentPage) : 1, 1), totalPages);

  return {
    page,
    pageSize: safePageSize,
    totalPages,
    displayTotalPages: Math.max(1, totalPages),
    canGoPrevious: totalPages > 0 && page > 1,
    canGoNext: totalPages > 0 && page < totalPages,
  };
}
