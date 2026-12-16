# Data Import data dictionary and PostgreSQL mapping

Runtime schema: [importSchemas](../../src/lib/importSchemas.ts), [ledger](../../src/lib/operationalData.ts), [validation/commit](../../src/lib/importEngine.ts). Migration: [004_data_import.sql](migrations/004_data_import.sql), included verbatim in [full SQL](postgresql-schema.sql) and the SQL fence in [schema guide](postgresql-schema.md). No migration has been run. Existing deployments must review current constraints and privileges before applying it.

## Tenant/contract fields (17; four optional extensions)

| Import field | Runtime | Database / rule |
| --- | --- | --- |
| Contract_No | contractNumber | leases.contract_number, unique |
| Space_ID | spaceCode + signingSpaceIds/signingGeometry | resolve global spaces.code to leases.space_id and immutable signing snapshots/lease-space relations; updates preserve original identity |
| Tenant_Company | tenantName | tenants legal name |
| Shop_Name | shopName | tenants shop name |
| Contact_Phone | contact | tenants contact; text preserves 0 |
| Start_Date / End_Date | startDate / endDate | leases.starts_on / ends_on; end > start for import |
| Area_Sqm | areaSqm | leases.area_sqm; >0, 3 decimals, signing area independent of geometry |
| Rental_Rate_Per_Sqm | rentalRate | leases.rental_rate_per_sqm; 2 decimals, THB/sqm/month |
| Min_Guarantee_Per_Sqm | minGuaranteeRate? | leases.min_guarantee_rate_per_sqm from existing migration; optional |
| Contract_Status | contractStatus | Active / Expiring / Pending / Expired |
| Opening_Status | openingStatus? | leases.opening_status; open / not-open / unknown |
| Remark | remark | leases.remark |

Imported contract status changes current descendant block status in the draft; published geometry and previous signing geometry remain unchanged. Update records use existing tenant IDs. New IDs use batch/row-derived external identifiers, mapped to UUIDs in a production service. Current active/pending overlapping contracts are rejected. The importer does not create zones, spaces, multi-space signing assignments or delete contracts.

## Revenue fields (9)

| Import field | Runtime ledger | Database |
| --- | --- | --- |
| Space_ID | spaceCode, spaceId, building, floor | monthly_revenue.space_id; resolve original or retained historical identity |
| Period | period (YYYY-MM) | period date normalized to first day |
| Amount_THB | amountThb | amount numeric(14,2), >=0 |
| Paid_THB | paidThb? | paid_thb numeric(14,2), nullable (not invented 0) |
| Gross_Sales_THB | grossSalesThb? | gross_sales_thb numeric(14,2), nullable |
| Contract_No | contractNumber? | lease_id nullable FK, linked signing identity and date range validated |
| Currency | validated THB | currency char(3) |
| Source_Reference | sourceReference? | source_reference |
| Remark | remark? | remark |

Source is `imported`. Existing PK (space_id,period,source) prevents duplicate source/month rows. Runtime allows one imported value per stable space/month. Explicit update moves the current value's provenance to the latest batch; import_rows retains previous values. Revenue sources are selected with precedence, never blindly summed. Frozen DEMO baseline and imported-row projection are documented in [Data Import](../DATA_IMPORT.md), including multi-space allocation limits; production must supply approved invoice allocation rules.

## Utility fields (7)

| Import field | Runtime | Database / rule |
| --- | --- | --- |
| Space_ID | spaceCode / stable spaceId / scope | utility_systems.space_id |
| Meter_ID | meterId / insight reference | utility_systems.reference; service reserves globally to one space/kind |
| Utility_Type | kind | power / water / cooling / exhaust |
| Reading_Date | date | utility_meter_readings.reading_date |
| Reading | reading | numeric(16,4), >=0 |
| Unit | unit | kWh / m3 / RT / m3/h, matched to kind |
| Status | status | Normal / Active / Available / Offline |

Use unique (utility_system_id,reading_date), preserve history and source batch/row. Power/water monotonic validation must check both adjacent readings under a meter-level lock, including all accepted rows of the batch. DB CHECK cannot validate ordering across rows; the service must enforce it in the same transaction. Meter reset/reassignment needs a separate explicit workflow. No route or layout dimension is inferred from a reading. Existing utility_systems supports null dimensions and empty diagram_route.

## Batch/provenance model

Browser `dmk-operational-data-v1`: `schemaVersion:1`, increasing `revision`, `revenue[]`, `meters[]`, `batches[]`. Each business record carries batchId,row,building,floor,spaceCode,spaceId. Receipt has id,dataset,mode,fileName,fileHash,sheetName,UTC timestamp,actor,imported/skipped counts,status,requestHash, optional row snapshots for compatibility. Each result row has row,status,issues,before,after. Raw file bytes are not persisted. Previous batch snapshots remain even after explicit updates.

Production `import_batches` adds authenticated imported_by, actor_label, workspace_fingerprint and unique external id. `import_rows` stores per-row statuses/issues/before/after. `leases` and `monthly_revenue` gain latest batch/row provenance; `utility_meter_readings` has batch/row FK. Persist batch and row snapshots before the referencing readings in one transaction. Use original DB UUIDs for references and retain code-at-signing fields. Consider composite provenance FKs and stricter service-owned grants during deployment hardening.

The local journal is tested for storage-write rollback, but cannot guarantee recovery from browser process termination or other devices. PostgreSQL must own transaction atomicity, authenticated RBAC, concurrency, idempotency, read source selection, audit/IP collection, retention and backups. Nothing here changes the documented Node/Express + PostgreSQL + Redis/object-storage deployment target or provisions it.


The Reports extension adds PTAX_Monthly_THB → leases.ptax_monthly_thb, TSC_Monthly_THB → leases.tsc_monthly_thb, Rev_Share_Pct → leases.revenue_share_pct, and Concession_Rule → leases.concession_rule. All are optional; missing remains unknown. [Migration 005 and field rules](report-data-model.md).
