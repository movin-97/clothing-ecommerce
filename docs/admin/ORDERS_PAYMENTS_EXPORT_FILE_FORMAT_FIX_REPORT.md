# Orders & Payments Export File Format Fix Report

**Project:** Elavin Fashion Hub (`oiagnrfirvhvvjzlnvbo`)  
**Date:** 2026-12-24  
**Backend Changes Required:** None (no database schema, RPC, RLS, or Edge Function changes required).  
**Frontend Deployment:** Strictly manual by user (Netlify was NOT deployed by the agent).

---

## 1. Root Cause Findings (Truthful Audit)

A full audit of `src/app/admin/orders/page.tsx`, `src/app/admin/payments/page.tsx`, `src/features/admin/components/AdminExportMenu.tsx`, `src/features/admin/services/admin-export-service.ts`, and `src/features/admin/utils/export-serializers.ts` found:

1. **Zero `text/plain` or `.txt` export code exists in the current repository.** The codebase already uses real generators (`CSV` with UTF-8 BOM, `ExcelJS` `.xlsx`, and `pdf-lib` `.pdf`).
2. **Turbopack SSR build blocker (resolved):** `next.config.ts` previously aliased `exceljs` only under `{ browser: ... }`, causing Client Component SSR under Next.js 16 Turbopack (`next dev`) to fail with `Module not found: Can't resolve '@aws-sdk/client-s3'` via `exceljs.nodejs.js` → `unzipper`. Fixed by aliasing `exceljs` unconditionally to `'exceljs/dist/exceljs.min.js'` in `turbopack.resolveAlias` and the server webpack alias.
3. **Missing Excel worksheets (added):**
   - Orders workbook previously had 6 sheets — **missing `Payment Transactions`** (now 7 sheets).
   - Payments workbook previously had 3 sheets — **missing `Linked Orders` and `Reconciliation Summary`** (now 5 sheets).
4. **MIME type & binary download hardening (fixed):**
   - Removed trailing semicolon from CSV MIME type (`text/csv;charset=utf-8;` → `text/csv;charset=utf-8`).
   - Added centralized `EXPORT_MIME_TYPES`, `createExportBlob()`, and binary magic-byte validation (`PK\x03\x04` for `.xlsx`, `%PDF` for `.pdf`).
   - Hardened `triggerBrowserDownload()` to reject any extension outside `.csv`, `.xlsx`, `.pdf`, reject empty blobs, and extend `URL.revokeObjectURL` cleanup delay from `1000ms` to `10000ms`.
5. **PDF metadata (added):** `pdfDoc` now sets `title`, `author`, `subject`, `creator`, and `creationDate`.
6. **Live site note:** Any plain-text download observed previously on `https://elavinfashionhub.elavintechsolution.in` requires manual Netlify deployment of the updated frontend build.

## 2. Files Modified

- `next.config.ts` — unconditional `exceljs/dist/exceljs.min.js` alias for Turbopack & Webpack server.
- `src/features/admin/utils/export-serializers.ts` — 7-sheet Orders XLSX, 5-sheet Payments XLSX, PDF metadata, `EXPORT_MIME_TYPES`, `createExportBlob()`, hardened `triggerBrowserDownload()`.
- `src/app/admin/orders/page.tsx` — wired `createExportBlob()`.
- `src/app/admin/payments/page.tsx` — wired `createExportBlob()`.
- `supabase/functions/_shared/orders-payments-export-validation.test.mjs` — real parser-level validation tests.

## 3. Data Completeness & Security Preserved

- Full filtered retrieval in `CHUNK_SIZE = 500` batches (never truncated by UI pagination or Supabase's 1,000-row cap).
- All date presets (`TODAY`, `YESTERDAY`, `THIS_WEEK`, `THIS_MONTH`, `THIS_YEAR`, `CUSTOM`) and business filters preserved.
- Sensitive columns (`razorpay_signature`, `payment_capture_claim_token`) strictly excluded.
- Gated behind `REPORT_EXPORT` permission and logged to `public.audit_logs`.
