export const STOREFRONT_PAGE_SIZE = 20;

export interface PageWindow {
  page: number;
  pageCount: number;
  offset: number;
  limit: number;
}

export function getPageWindow(page: number, totalCount: number, pageSize = STOREFRONT_PAGE_SIZE): PageWindow {
  const limit = Math.min(Math.max(Math.floor(pageSize) || STOREFRONT_PAGE_SIZE, 1), STOREFRONT_PAGE_SIZE);
  const pageCount = Math.ceil(Math.max(0, totalCount) / limit);
  const normalizedPage = pageCount === 0 ? 1 : Math.min(Math.max(Math.floor(page) || 1, 1), pageCount);
  return { page: normalizedPage, pageCount, offset: (normalizedPage - 1) * limit, limit };
}
