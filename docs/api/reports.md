# Report catalog and analytics API

## Routes

| Method / path | Contract |
| --- | --- |
| GET `/api/mock/commercial/analytics` | Seeded workspace projection; query filter names below; numeric `year`; returns complete catalog/projection |
| POST `/api/mock/commercial/analytics` | `{workspace, filters}`; validates the existing CommercialWorkspace and report-specific filters; no server writes |
| POST `/api/mock/reports/export` | `{workspace, filters, reportId}`; regenerates the filtered projection server-side and returns genuine XLSX; `reportId` from catalog |
| GET/POST `/api/mock/commercial/reports` | Existing report API remains available for backward compatibility |

Successful analytics/export responses use `Cache-Control: no-store`. Unknown resource 404, invalid analytics request/filter 400, domain errors 422, snapshot over 8,000,000 decoded characters 413. Export invalid payload/report ID returns 422, oversized snapshot 413. Exported numbers stay numeric and IDs/contact fields text; strings are not evaluated as formulas. CSV uses the existing client sanitizer. PDF is browser print/save, not a fake server PDF endpoint.

## Filters

`building` (default Terminal 2, empty=all), `floor` (all/main/exact scope), `year` (2000–2100), `period` (ytd/year/12m/q1/q2/q3/q4), optional `month` (YYYY-MM, current-term calculation month), `query`, `zoning`, `status` (Occupied/Vacant/On Process), `expiryTier` (30/60/90), `billingRule`, `transition` (merge/split/restored/new-operator/renewal/unknown), `occupancyBand` (below80/80plus/full), `sort` (asc/desc), `auditModule`, `auditAction`, `auditDays` (30/90/all).

Recorded history responds only to location/calendar-period filters; current row search and zone/status filters are not retroactively applied to aggregate frozen history. Audit filters the supplied system-wide events by date/module/action/query and does not infer location from text. Unknown/partial coverage is explicit. Active report URL state uses `report=<catalog id>` and the same filter names.

## Workspace extensions

- Tenant optional fields: `ptaxMonthlyThb`, `tscMonthlyThb`, `revenueSharePct`, `concessionRule` (`fixed-only|max-share-minimum|share-only|minimum-only`). Zero and missing are distinct. PTAX/TSC are signed monthly amounts, no statutory percentage assumptions. Old records remain valid.
- `workspace.defaultRate?`: existing admin fixed-rate assumption for opportunity estimates.
- `workspace.auditEntries?`: validated current local records; areas Admin/Editor/Tenants/Reports, optional `ipAddress`. Actor/IP are caller-supplied **mock context**, not authentication. Production must derive them server-side.
- `workspace.operationalData?`: existing imported revenue/gross sales, meter readings and batch summaries. Browser analytics omits large per-row receipt snapshots; full receipts remain in local import persistence.
- Contract history now carries optional original `areaSqm`, `rentalRate`, `companyName` when supplied by a real Tenant record. Unknown fixture prior values remain missing, never inferred from current areas.

## Response families

`{demo:true, asOf, filters, calculationMonth, catalog, dashboard, totals, financeRows, months, occupancy, vacancies, expiry, history, audit, meters, quality, importedRevenue, historicalSnapshots, recordedRevenue, options, basis, readSources}`.

- `catalog`: 11 stable IDs, label, group and source requirement.
- `dashboard`: the existing shared current indicator projection, including `billingEstimate` with month/known/expected/knownSubtotalThb/amountThb. Fixed-rent forecast is retained separately.
- `financeRows`: one lease, location/zoning, current descendants, operating state and finance (fixedRent,ptax,tsc,minimum,share,grossSalesThb,concession,appliedRule,total,missing). Unknown values are null.
- `totals`: each amount includes complete amount (null if incomplete), known subtotal and known/expected contract counts.
- `months`: recorded billed amount, source/expected scope counts, original vacancy area/units/coverage and current-month fixed run rate. Historical invoice components are not invented.
- `occupancy`: current rentable/occupied/on-process/vacant units and areas with area occupancy rate (null with no area).
- `history`: original contract/signing codes, current descendants/operators, source events and known comparable rate uplift. Filters never rewrite source references.
- `audit`: actual supplied retained events within time range; missing IP remains absent.
- `meters`: latest imported reading, full imported history, original/current IDs, previous date and cumulative consumption only when available.
- `quality`: actionable completeness/coverage messages, not automatic business-data repairs.

Read [formulas and provenance rules](../REPORTS.md). [Concrete mock example](../../data/seed/reports-example.json) is generated reproducibly by `scripts/generate-report-examples.mjs`; it contains a valid request workspace, known imported sales and a resulting estimate. The illustrative data is not silently inserted into existing browser persistence.

## Import compatibility

Tenants_Contracts adds four optional headers: `PTAX_Monthly_THB`, `TSC_Monthly_THB`, `Rev_Share_Pct`, `Concession_Rule` (17 columns total). Old 13-column files still validate. Omitted new optional columns preserve existing fields in explicit updates; a supplied blank clears them to unknown. Existing source fields, key validation, preview/confirm/idempotency and before/after receipts remain in place. The real monthly sales source is `Monthly_Revenue.Gross_Sales_THB`, optionally tied to `Contract_No`.

No new endpoint writes PostgreSQL. A production service should accept authoritative filter scope rather than trust browser workspace/audit data, enforce report permissions and record successful downloads/print requests with its own actor/IP policy.
