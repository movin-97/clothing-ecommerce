# Tax Invoice Design & Signature Report

**Project:** Elavin Fashion Hub / ATELIER Women  
**Date:** 2026-12-23

---

## Signature & Company Identity Handling

- Removed the blank horizontal signature line and generic `AUTHORIZED SIGNATORY` placeholder from both HTML preview and PDF output.
- Always retains the clean legal entity identity block: **`For ${seller.legalName}`** alongside the statutory computer-generated electronic invoice declaration (*"This is a computer-generated Tax Invoice and does not require a physical signature."*).
- Renders an actual `signatureImageUrl` or `authorizedSignatoryName` **only** when explicitly configured by the administrator — zero fake signatures, names, or company seals.
