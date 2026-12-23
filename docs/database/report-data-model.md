# Report financial fields and database mapping

Migration [005_report_financial_terms.sql](migrations/005_report_financial_terms.sql) is additive and included in [complete SQL](postgresql-schema.sql) / [Markdown DDL](postgresql-schema.md). It is proposed SQL only and has not been executed. Review deployment catalog/constraints before applying to an existing database.

| API / import / UI | PostgreSQL | Validation / meaning |
| --- | --- | --- |
| Tenant.ptaxMonthlyThb / PTAX_Monthly_THB | leases.ptax_monthly_thb numeric(14,2), nullable | Signed monthly PTAX, >=0; missing is unknown |
| Tenant.tscMonthlyThb / TSC_Monthly_THB | leases.tsc_monthly_thb numeric(14,2), nullable | Signed monthly TSC, >=0 |
| Tenant.revenueSharePct / Rev_Share_Pct | leases.revenue_share_pct numeric(5,2), nullable | 0–100%, two decimals |
| Tenant.concessionRule / Concession_Rule | leases.concession_rule text, nullable | fixed-only, max-share-minimum, share-only, minimum-only |
| Minimum guarantee / sqm | existing leases.min_guarantee_rate_per_sqm | Existing optional field, exposed in Tenant financial edit form |
| Report actor snapshot | audit_log.actor_label | Demo actor label separate from authenticated actor_id |
| Optional trusted IP | audit_log.actor_ip inet | Production capture from approved trusted proxy/server context; browser does not fabricate it |
| Report/Admin/Editor/Tenants module | audit_log.module_key text | Indexed by module/time; existing report RBAC module remains reports |

The runtime uses optional fields for backward compatibility, projection output uses null for missing calculations, and DB uses NULL. Do not backfill unknown financial terms with 0 or assign a universal concession rule. Browser seeds demonstrate a few explicitly labeled terms; saved contracts are preserved. New columns are also represented in generated insert-only DEMO lease seed statements.

## Reused sources; no duplicate report database

| Report | Existing normalized source |
| --- | --- |
| Revenue/forecast | monthly_revenue + lease terms/assignments + opening_status; billing estimate separate from reported source |
| Tenant/zoning | tenants, leases, lease_space_assignments, spaces, zone_categories, levels/scopes/buildings, media |
| Occupancy/vacancy | effective publications + revision geometry, rentable usage/area, occupancy_snapshots |
| Expiry | signed starts_on/ends_on/status and original lease-space identity |
| History/rate comparisons | retained leases, immutable signing fields, space_change_events/members |
| Audit | audit_log; real service owns actor/IP, immutable logging, access and >=90-day retention policy |
| Utility | utility_systems + utility_meter_readings from migration 004 |
| Data quality/import status | nullable source fields, import_batches/rows and source snapshot coverage |

Calculated KPI tables are unnecessary. Calculate on read or use explicitly versioned/materialized reporting views when a real service's workload requires them. Do not persist a second independently editable total that drifts from the contract or invoice.

## Formula and temporal boundaries

Fixed rent = original signing area × fixed rate. PTAX/TSC are monthly THB amounts. Apply only the lease's configured concession: fixed-only=0, share-only=sales×%, minimum-only=signing area×minimum rate, max-share-minimum=greater of the latter two. MAX requires both inputs; missing sales cannot be replaced by billed revenue. Multi-space sales must be complete and unambiguous. Sum a signing lease once, never once per current descendant.

The current demo compares current terms against a chosen month's imported sales and labels the result an estimate. **Historical invoices are not recalculated from edited current terms.** A production service needs immutable invoice lines or effective-dated financial terms, signed document verification and approved allocation/rounding policies before historical charge-component reports are authoritative. Recorded aggregate billing and fixed DEMO snapshots remain separate, using documented source precedence. PTAX/TSC monthly charge fields do not encode statutory tax advice.

Vacant-since, prior fixture contract area/rate, meter tariffs and verified audit IP are not captured where the source lacks them. They remain unknown. Estimated opportunity uses the existing admin default fixed rate and is identified as an assumption, not minimum guarantee. Source/coverage counts accompany monthly aggregate totals so a partial import cannot masquerade as complete building revenue.

All metadata changes through Tenant editing/import preserve signing IDs/geometry and use existing audit/receipt flows. Clearing a financial field is also logged; before/after import snapshots remain available. No source history or current browser data is deleted by this migration.


## Renewal relationships

Migration 006 extends the same leases/media/tenant model with immutable predecessor/root links, signing party snapshots, document versions, deposit amount and alert preferences. No duplicate report aggregates are added. Shared current indicators exclude scheduled successors; original accounting references remain unchanged. [Field mapping](lease-data-model.md).

## Hosted API response recovery (2026-12-17)

The transport diagnostic/retry change adds no persisted fields, tables, payload fields or migrations. HTTP status and cf-ray are transient client error metadata; no duplicate business audit events or changes to signing/history data are introduced. Existing API-to-DB mappings remain authoritative. [Diagnosis and deployment limits](../HOSTED_API_TROUBLESHOOTING.md).
