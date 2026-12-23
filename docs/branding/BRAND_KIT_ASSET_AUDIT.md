# Brand Kit Asset Audit — Elavin Fashion Hub

**Date:** 2026-12-23
**Source Archive:** `Elavin_Fashion_Hub_Reference_Redesign_Brand_Kit.zip` (preserved untouched)

## 1. Asset Inventory Summary
- **`01-logos/`** (26 files): Primary stacked, horizontal light/dark/transparent, emblem recolors (burgundy, gold, ink, white), and wordmark-only lockups in both SVG and PNG.
- **`02-social-profiles/`** (11 files): 1080×1080 profile images (Instagram, Facebook, X, LinkedIn, YouTube), app icon light, circular & rounded emblem avatars.
- **`03-favicons/`** (10 files): `favicon.ico`, `favicon.svg`, and PNG sizes `16`, `32`, `48`, `64`, `180`, `192`, `256`, `512`.
- **`04-banners/`** (33 files): Desktop/mobile website hero, social headers, and campaign banners (JPG/PNG/SVG).
- **`05-brand-elements/`** (8 files): Divider and leaf motifs in burgundy and gold (SVG/PNG).
- **`06-guidelines/`** (2 files): `brand-colors.json`, `brand-tokens.css`.
- **`07-previews/`** (3 files): `banner-system-qa.jpg`, `favicon-size-qa.jpg`, `logo-system-qa.jpg`.
- **`08-source/`** (2 files): `editorial-fashion-photo.jpg`, `emblem-traced-source.svg`.

## 2. Official Brand Palette (`06-guidelines/brand-colors.json`)
| Token | HEX | Usage |
| :--- | :--- | :--- |
| Deep Burgundy | `#5B0B2D` | Primary brand accent & dark lockups |
| Burgundy Dark | `#3E071E` | Favicon background & dark hero surfaces |
| Champagne Gold | `#D8B46F` | Favicon monogram, hairline loader sweep, gold accents |
| Champagne Light | `#E9D2A0` | Soft highlight accents |
| Warm Ivory | `#F8F1E8` | Editorial light surface |
| Ivory Deep | `#F1E5D8` | Secondary warm neutral |
| Blush | `#E9D9D5` | Subtle warm tint |
| Ink | `#2B2024` | High-contrast dark ink |
| White | `#FFFFFF` | Clean card/surface base |

## 3. Typography (`06-guidelines/brand-tokens.css`)
- Headings: `"GFS Didot", "Bodoni MT", serif` (vector-outlined inside supplied SVG logos)
- Body: `"Inter", "Helvetica Neue", sans-serif`

## 4. Assets Selected & Installed
- `src/app/favicon.ico` ← `03-favicons/favicon.ico` (4,477 bytes)
- `src/app/icon.svg` ← `03-favicons/favicon.svg` (531 bytes — `#3E071E` + `#D8B46F` serif `E`)
- `src/app/icon.png` ← `03-favicons/favicon-48.png` (1,277 bytes)
- `src/app/apple-icon.png` ← `03-favicons/favicon-180.png` (3,805 bytes)
- `public/brand/` ← `icon-192.png`, `icon-512.png`, `emblem-burgundy.svg`, `emblem-gold.svg`, `header-horizontal-light-transparent.svg`, `header-horizontal-dark-transparent.svg`, `primary-stacked-light-bg.svg`, `primary-stacked-dark-bg.svg`, `divider-gold.svg`, `leaf-gold.svg`
