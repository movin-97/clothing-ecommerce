# Edge Function Deployment Report — Elavin Fashion Hub / ATELIER Women

**Date:** 2026-12-22  
**Project Reference:** `oiagnrfirvhvvjzlnvbo` (`ecommerce-store`)  
**Deploy Method:** `pnpm exec supabase functions deploy --use-api --yes --remote` (no `--prune`)

| Function | Remote Version | `verify_jwt` | Status |
| :--- | :---: | :---: | :--- |
| `create-razorpay-order` | v10 | `false` (in-handler JWT) | `DEPLOYED AND RUNTIME VERIFIED` (`OPTIONS` exact CORS `200`, unauth `401`) |
| `verify-razorpay-payment` | v9 | `false` (in-handler JWT + HMAC) | `COMPLETED AND VERIFIED` (`ACTIVE`) |
| `razorpay-webhook` | v10 | `false` (raw-body HMAC) | `DEPLOYED AND RUNTIME VERIFIED` (missing sig `400`) |
| `sync-razorpay-payment` | v4 | `true` | `COMPLETED AND VERIFIED` (`ACTIVE`) |
| `process-razorpay-refund` | v6 | `true` | `DEPLOYED AND RUNTIME VERIFIED` (unauth `401`) |
| `download-invoice-pdf` | v7 | `false` (in-handler JWT + RBAC) | `COMPLETED AND VERIFIED` (`ACTIVE`) |
| `invite-staff-member` | v1 | `true` | `DEPLOYED AND RUNTIME VERIFIED` (unauth `401`) |
| `guest-order-tracking` | v1 | `false` (HMAC OTP + grant + JWT for `claim_order`) | `DEPLOYED AND RUNTIME VERIFIED` (`OPTIONS` exact CORS `200`, zero-enum `200`, invalid OTP `401`, unauth claim `401`) |
