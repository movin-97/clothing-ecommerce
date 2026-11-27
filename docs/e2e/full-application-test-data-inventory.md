# ATELIER WOMEN — Full-Application Test Data Inventory

> **Audit Date**: 2026-11-25T17:04:24.005Z  
> **Environment**: Remote Supabase Cloud PostgreSQL  
> **Purpose**: Record all dynamic entities and test fixtures utilized during E2E verification

---

## 1. Active Test Entities

| Entity Type | Entity ID / Identifier | Slug / SKU / Title | Status | Retention Action |
| :--- | :--- | :--- | :---: | :--- |
| **Product** | `1c254e6e-72ec-447b-91fd-99ae117ff7c0` | `zari-woven-chanderi-anarkali-834513` | Active | Retained (Sample Catalog Item) |
| **Category** | `2982e481-d671-4a23-9d55-f7e4caf29bd4` | `test-silks-834513` | Active | Retained (Core Hierarchy) |
| **Collection** | `acbc5244-4f45-40df-bca3-fdcb2620362e` | `kurta-sets` | Active | Retained (Lookbook Fixture) |
| **SKU / Stock** | `SKU-AW-PLT-834513` | `Size M / Pure Chanderi` | Active | Retained (Inventory Test Item) |
| **Order** | `60c96b47-a769-4e45-8dc1-eb04dbb804a7` | `AW-ORD-60C96B47` | Active | Retained (Order Tracking Fixture) |
| **Customer** | `8db2fce8-a35b-47ef-9a0a-ca39ccaebab5` | `movin@gmail.com` | Active | Retained (Primary Test Profile) |
| **Razorpay Order** | `order_U4TVzcNsr4DNZO` | `Amount: ₹8,990` | Created | Retained in Razorpay Test Dashboard |

---

## 2. Data Safety & Isolation Verification

- **Zero Production Disruption**: All tests executed exclusively in TEST mode with test credentials.
- **Zero Real Card Charges**: Razorpay test mode used without live financial settlements.
- **No Unapproved Migrations**: Database schema modifications strictly guarded per project governance.
