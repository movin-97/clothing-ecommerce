# Maintenance Page `Try Again` Root Cause Report — Elavin Fashion Hub

**Date:** 2026-12-23
**Supabase Project:** `ecommerce-store` (`oiagnrfirvhvvjzlnvbo`, `production`)
**Storefront:** `https://elavinfashionhub.elavintechsolution.in`

## 1. Exact Root Cause
`src/app/maintenance/MaintenanceClientView.tsx` appended an unknown cache-buster query parameter (`&_=${Date.now()}`) to the Supabase PostgREST REST URL:

```text
GET /rest/v1/store_settings?select=value&key=eq.general&_=<timestamp>
```

PostgREST parses every non-reserved query parameter as a column filter expression (`column=operator.value`). Because `_=<timestamp>` is not a valid PostgREST operator, Supabase rejected **every single `Try Again` click** with **HTTP `400 Bad Request` (`PGRST100`)**:

```json
{"code":"PGRST100","details":"unexpected \"1\" expecting \"not\" or operator (eq, gt, ...)","hint":null,"message":"\"failed to parse filter (123456)\" (line 1, column 1)"}
```

The catch block turned that HTTP `400` into `"Could not check store status. Please check your connection and try again."` even though Maintenance Mode was already saved as `false` in `public.store_settings`.

## 2. Live Evidence Collected
| Probe | HTTP Status | Result |
| :--- | :---: | :--- |
| `GET .../store_settings?select=value&key=eq.general&_=123456` | **`400`** | `PGRST100` — `failed to parse filter (123456)` |
| `OPTIONS .../store_settings?select=value&key=eq.general` (with `cache-control,pragma`) | `200` | CORS allows `apikey,authorization,cache-control,pragma` |
| `GET .../store_settings?select=maintenanceMode:value->maintenanceMode&key=eq.general` | **`200`** | `[{"maintenanceMode":false}]` |

## 3. Fix Applied (Frontend Only — Zero Backend Changes Needed)
- Removed `&_=${Date.now()}` from [src/app/maintenance/MaintenanceClientView.tsx](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/src/app/maintenance/MaintenanceClientView.tsx).
- Narrowed projection to `select=maintenanceMode:value->maintenanceMode&key=eq.general` so the response returns **only** `[{"maintenanceMode":false}]` / `[{"maintenanceMode":true}]` (minimal public payload, no extra store fields).
- Kept `cache: 'no-store'`, `Cache-Control: no-cache`, `Pragma: no-cache`, 10s `AbortController` timeout, `inFlightRef` concurrency guard, and strict fail-closed boolean validation (`typeof rows[0]?.maintenanceMode === 'boolean'`).
- Updated still-maintenance message to `"Our store is still under maintenance. Please check again shortly."`.
- Added regression assertion in [branded-maintenance-page.test.mjs](file:///c:/Users/MovinD/Desktop/new/clothing-ecommerce/supabase/functions/_shared/branded-maintenance-page.test.mjs) forbidding `&_=` on PostgREST queries.
