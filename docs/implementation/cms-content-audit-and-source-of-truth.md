# CMS content audit and source of truth

Audit date: 2 December 2026. Scope: `/size-guide`, `/shipping`, `/returns`, `/garment-care`, `/about`, `/privacy`, `/terms`.

## Initial implementation audit

| Route | Before implementation | CMS record / workflow | Main mismatch found | Resulting integration |
| --- | --- | --- | --- | --- |
| `/size-guide` | Client component loaded charts after hydration and showed a loading state. It also held local fallback measurements. | Published category charts existed for Kurtis and Kurta Sets; content page record was missing. Admin has a size-chart editor and page editor. | Local chart fallback could be mistaken for approved measurements; page title and explanation were hardcoded. | Server loads published category charts; CMS controls all page copy and SEO. No invented size fallback remains. |
| `/shipping` | Client page loaded CMS copy and rates after hydration; on failure it used a local State/UT rate schedule. | Published CMS row existed. Configured shipping settings and State/UT rates exist separately. | Local fallback schedule did not match the configured live rate data; copy repeated operational values. | CMS supplies explanation; settings and enabled destination rates render separately from current database configuration. No local rate fallback is rendered. |
| `/returns` | Hardcoded banner and metadata said no returns, size exchange only, and video for every exchange. | Published CMS row existed, with stale policy language. | Contradicted the approved 168-hour policy. Current customer UI supports size exchange and product-issue requests; it does not expose a standard return action. Video is requested for defect evidence, not every size exchange. | CMS copy explains the strict window and distinguishes the supported account actions from support-reviewed standard returns. The order workflow was not changed. |
| `/garment-care` | Entire page was hardcoded. | No CMS page record existed; Admin CMS uses existing CMS page editor. | Unsupported claims included silk, Chanderi, linen, wool, organic dyes, handwoven production and supplied dust covers. | Page body, title, eyebrow, summary and SEO are CMS fields. Care advice defers to each garment label and avoids composition guarantees. |
| `/about` | Client-rendered CMS body with hardcoded title/description metadata. | Published CMS row existed. | Old copy described Elavin as a dedicated label and made unsupported design/fabric claims. | CMS describes the retailer/reseller model and the two primary product categories. |
| `/privacy` | Client-rendered CMS body with hardcoded metadata; published content had four short sections. | Published CMS row existed. | Missing meaningful account, order, processor, evidence, retention and customer-control disclosures; legal identity and grievance details were not verified. | Expanded, CMS-managed notice describes observed data flows, avoids absolute guarantees and identifies unresolved legal details. |
| `/terms` | Client-rendered CMS body with hardcoded metadata; published content had five sections. | Published CMS row existed. | Return text conflicted with the approved window; legal identity, cancellation and refund wording was incomplete. | Expanded CMS terms align with current payment, fulfilment, cancellation and return behavior without inventing entity or court details. |

### Data and workflow facts checked

- Supabase `cms_pages` has published rows for `about`, `our-story`, `privacy`, `returns`, `shipping` and `terms`; the `size-guide` and `garment-care` rows were absent when audited. Existing published copy is stale and is not overwritten by this code change.
- Supabase `size_guides` has published category charts for `kurtis` and `kurti-sets`, including XS–XXL values. The public page queries those rows rather than supplying measurements.
- Store shipping settings are separate from CMS. The live configuration audited was a ₹1,500 free-shipping threshold after coupon discounts and before shipping, 500g slabs, ₹250 cap, and 36 enabled State/UT rates. The page reads current settings/rates and does not use its old local fallback table.
- Checkout calculates serviceability from a six-digit PIN code. This page does not alter the shipping calculator.
- The standard request eligibility calculation is 168 hours from `delivered_at`, requiring Delivered status; at the exact cutoff it is expired. This implementation documents the rule and leaves enforcement to existing order/database code.
- Customer account request code supports size exchange and product-issue requests. Defect requests require unboxing evidence; the current UI may direct the customer to WhatsApp. Standard fit/preference returns are not currently represented by a dedicated account action. The public copy does not pretend that action exists.
- The customer cancellation service creates a cancellation request for review. Existing FAQ/order lifecycle says cancellation is unavailable after dispatch or delivery. This change does not alter that workflow.
- The storefront uses Supabase Auth/PostgreSQL/Storage and Razorpay. No dedicated storefront analytics SDK was found in the source searched. This does not establish what infrastructure-level logs the hosting or providers retain.

## Cross-page business source of truth

| Topic | Verified statement to use consistently | Source / boundary |
| --- | --- | --- |
| Business model | Independent retailer/reseller sourcing garments from wholesale suppliers and vendors; no manufacturing claim. | User-approved business brief. |
| Primary categories | Women’s Kurtis and Kurta Sets; other collections may be added. | Catalog and user-approved brief. |
| Fabrics | Published catalog includes Pure Cotton, Cotton, Combed Cotton, Cotton Cambric, Cotton / Modal, Cotton Viscose, Cotton Blend and Georgette labels. Do not infer SKU percentages or certifications. | Product `fabric` attributes; per-SKU detail remains authoritative. |
| Size values | Only published Admin category chart values may be shown. | `size_guides` published rows. |
| Shipping | Current settings and destination rates; threshold after coupon and before shipping; configured weight slabs and cap; PIN-code serviceability. | Store settings, `shipping_state_rates`, and checkout quote. |
| Return / exchange | Strict 168 hours from actual delivery timestamp; requests only after Delivered. Supported account actions differ by request type. | Existing eligibility helper, order UI and database enforcement. |
| Defect evidence | Continuous, unedited unboxing evidence is required by the standard verification process for damaged/defective claims. Do not say it is required for ordinary size exchange. | Current issue request flow. |
| Payments/refunds | Razorpay handles online payment; order payment status depends on verification. Refund submission is not a guarantee of approval or a processing duration. | Existing payment and refund code. |
| Legal identity | Do not state a legal entity, registered office, GSTIN or court jurisdiction until verified. Configured brand/contact values do not prove legal identity. | Store settings are not legal-registration evidence. |
| Grievance | Customer support contact is not automatically the statutory Grievance Officer. Obtain the officer’s name/designation/contact before asserting the role. | E-Commerce Rules requirements; missing business input. |

## Legal review notes (as of 2 December 2026)

- The DPDP Act, 2023 and DPDP Rules, 2025 have staged commencement. The official 13 November 2025 commencement materials schedule some provisions from publication, provisions including Act section 6(9), section 27(1)(d) and Rule 4 from 13 November 2026, and most substantive provisions from 13 May 2027. Do not state that the complete framework is already effective.
- The Consumer Protection (E-Commerce) Rules, 2020 include marketplace/entity disclosure and grievance-handling obligations, including acknowledgement within 48 hours and redress within one month. Business identity and a designated Grievance Officer require confirmation.
- The 2026 E-Commerce Amendment Rules were notified for commencement on 1 January 2027 and are not described here as in force on this audit date.
- Generated policy copy requires review by qualified Indian counsel before publication.

Official sources:

- [MeitY DPDP Act commencement notification (G.S.R. 843(E), 13 November 2025)](https://www.meity.gov.in/static/uploads/2025/11/c56ceae6c383460ca69577428d36828b.pdf)
- [MeitY Digital Personal Data Protection Rules, 2025](https://www.meity.gov.in/static/uploads/2025/11/53450e6e5dc0bfa85ebd78686cadad39.pdf)
- [Consumer Protection (E-Commerce) Rules, 2020](https://consumeraffairs.nic.in/sites/default/files/E%20commerce%20rules_0.pdf)
- [Consumer Protection (E-Commerce) Amendment Rules, 2026 Gazette](https://egazette.gov.in/WriteReadData/2026/276125.pdf)

## Publication state and remaining inputs

This implementation updates local CMS defaults and page rendering only. It does not write production CMS rows, apply a migration, or deploy the frontend. The Admin CMS can now list the two absent slugs from local defaults so an authorized editor can save and publish them. The six existing records still require review and publishing through Admin CMS. Until the site code is deployed and those records are published, production page content/metadata is unchanged; the two missing CMS-backed routes will not have published page content.

Before publication, confirm: legal entity name, legally valid business/principal address, GSTIN applicability and value, statutory Grievance Officer name/designation/contact, privacy grievance contact, data retention schedule, return shipping responsibility, and approved handling/refund process for standard returns. Review the account UI gap for standard returns separately; it was not changed under this task’s scope.

## Industry structure references

Structure and customer clarity were benchmarked against publicly available Indian fashion retailer size, return, shipping and privacy pages. No competitor policy terms were copied:

- [Fabindia size guide](https://www.fabindia.com/pages/size-chart)
- [Fabindia return and exchange policy](https://www.fabindia.com/pages/return-exchange)
- [BIBA return policy](https://www.biba.in/return-policy.html)
- [BIBA shipping policy](https://www.biba.in/uk/shipping-policy.html)
- [BIBA privacy policy](https://www.biba.in/row/privacy-policy.html)
