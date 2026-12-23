# Supabase Edge Function Deployment Report — Elavin Fashion Hub

**Date:** 2026-12-23
**Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`, `production`)

## Deployed Edge Functions Inventory
| Function | Version | Status | `verify_jwt` | Backend Status |
| :--- | :---: | :---: | :---: | :--- |
| `create-razorpay-order` | 18 | `ACTIVE` | `false` | Already deployed (includes Maintenance Mode `503` + Global Price Adjustment) |
| `invite-staff-member` | 8 | `ACTIVE` | `true` | Already deployed (includes all 9 roles + non-SuperAdmin escalation guard) |
| `download-invoice-pdf` | 14 | `ACTIVE` | `false` | Already deployed (includes Tax Invoice calculation & layout fixes) |
| `razorpay-webhook` | 16 | `ACTIVE` | `false` | Already deployed |
| `guest-order-tracking` | 9 | `ACTIVE` | `false` | Already deployed (includes Resend API + fixed column list) |
| `process-razorpay-refund` | 12 | `ACTIVE` | `true` | Already deployed |
| `sync-razorpay-payment` | 10 | `ACTIVE` | `true` | Already deployed |
| `verify-razorpay-payment` | 15 | `ACTIVE` | `false` | Already deployed |

**Total Inspected:** 8 | **Already Deployed & ACTIVE:** 8 | **Newly Deployed:** 0 (no pending local changes)

## Required Secret Names Verified (Names Only — Zero Values Printed)
- `ALLOWED_ORIGIN` — Configured
- `GUEST_OTP_FROM_EMAIL` — Configured
- `GUEST_OTP_SECRET` — Configured
- `RAZORPAY_KEY_ID` — Configured
- `RAZORPAY_KEY_SECRET` — Configured
- `RAZORPAY_WEBHOOK_SECRET` — Configured
- `RESEND_API_KEY` — Configured
- `SUPABASE_*` platform secrets (`URL`, `ANON_KEY`, `SERVICE_ROLE_KEY`, `DB_URL`, `JWKS`, `PUBLISHABLE_KEYS`, `SECRET_KEYS`) — Configured
