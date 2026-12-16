# Tenant and analytics mock API

These routes are stateless Next.js mocks. A GET returns seeded Terminal 2 data. A POST calculates a result from the browser's current workspace, so saved edits, lease status, and Merge / Split history are reflected. The browser supplies empty plan documents for registered floors that have yet to be drawn. Plan blocks accept custom zone names from Admin. [Administration](../ADMIN.md)

The commercial adapter obtains all-floor local inputs through `useWorkspaceData`, rather than invoking the selected-floor Viewer hook with implicit Terminal 2/Floor 1 arguments. Thus switching resource pages or any of the eleven reports does not issue an unrelated `GET /floor-plans/terminal-2/floor-1`. Resource POSTs and retry/error handling remain active. Snapshot inputs refresh on local workspace events, relevant storage events and focus; Reports/Dashboard still select published geometry and Tenants still uses drafts. Admin uses its master-settings hook. No endpoint, payload field, fixture schema or database column is added by this read-path change.

| Method and route | Returns |
| --- | --- |
| `GET /api/mock/commercial/tenants` | Seeded directory rows with location, zoning, monthly rent, days to end, photo IDs, and sample billing and compliance data. The response includes the photo catalog. |
| `POST /api/mock/commercial/tenants` | The same directory projection for the submitted workspace. |
| `GET /api/mock/commercial/reports` | Seeded commercial and lease history projections. |
| `POST /api/mock/commercial/reports` | The same projections for the submitted workspace. |
| `POST /api/mock/commercial/tenant-change` | A validated save or remove response, with the target location and optional space status change. |

## POST body

Send `workspace` with `plans` (1 to 100 plan documents), `tenants` (up to 10,000 records), and `expiryDays` (1 to 365). The browser adapter sends plan geometry and event history, but clears background bytes and embedded logos. Logos are restored from local tenant records for display.

For `tenant-change`, include `change` with one of these forms.

- `{ "action": "save", "tenant": { ... } }` uses the local tenant schema, including an ID, signing space code, names, contract status and location when applicable.
- `{ "action": "remove", "id": "tenant-id" }` refers to an existing tenant record.

A successful mutation mock returns `demo: true`, `tenant` (replacement record or null), `previousId`, `location`, and `statusChange` (internal block ID, code and new status, or null for a historical space). The mock rejects a change to the signing location, a duplicate contract number, a new lease for a space with a linked current contract, and removal of a record protected by Merge / Split history. The browser adapter applies the returned change to the saved plan and tenant records, preserving the background and logo.

## Directory image and billing fields

Both directory methods include a `photos` catalog. A row's `photoId` references the zoning sample in that catalog. Each entry includes `url`, `alt`, `author`, `sourceUrl`, `license`, and `licenseUrl`. Image URLs point to local demo assets. The directory shows the photo and its attribution for the selected lease.

`rows[].billing` is null for leases without a demo billing record. When the tenant ID and contract number match the fixture, the response supplies this projection.

```json
{
  "contractNumber": "DMK-2026-001",
  "deposit": { "status": "Paid", "months": 3 },
  "latestInvoice": { "number": "DEMO-INV-2026-11-001", "status": "Settled" },
  "fireSafetyValidUntil": "2027-11-30"
}
```

The browser uses `daysUntilEnd` for the 0–30, 31–60, and 61–90 day filters. These bands are mutually exclusive. Billing and photo fields are response projections. The submitted tenant records, report endpoint, and mutation contract retain their existing format.

## Analytics calculations

- `rent`, `area`, and `zonings` use active and expiring leases with current mapped spaces. Rent is area multiplied by the contract rate. When one lease has several current descendants, rent is counted once and assigned to the zoning of its first current descendant.
- `floors` and `spaces` summarize saved map geometry and applicable contract statuses. The detailed table and CSV default to Terminal 2 Floor 1 and can be filtered to another floor or all floors.
- `expiry` returns cumulative 30, 60, and 90 day windows with counts and estimated monthly rent. `expiryBands` returns exclusive `from`/`to` ranges of 0–30, 31–60, and 61–90 days, each with `count`, `rent`, and `leases` containing `spaceCode` and `shopName`. `asOf` is the current Bangkok calendar date.
- `trend` returns sample portfolio billing from `data/seed/commercial-report.json` when Terminal 2 Floor 1 is in the workspace. Entries contain `period` in YYYY-MM format and `amountThb`. `trendYear` identifies the reporting year, and `trendTargetThb` gives the monthly target, or null when the sample is unavailable. The period selector changes the months rendered in the chart. Billing samples are independent of the estimates calculated from leases.
- `minGuaranteeAverage` is the area-weighted mean of `tenant.minGuaranteeRate` on eligible mapped leases with a known rate, or null when no positive area has a known rate. A zero rate is valid. Lease records with no rate omit that field.
- `contracts` carries signing IDs, current IDs, and space history across the submitted floors. The separate history CSV follows the search filter.

The dashboard uses CSV export and the browser's Print / Save PDF dialog. Availability of printing depends on the browser.

## Errors and production integration

The error envelope contains `demo: true` and `error.code` / `error.message`. Unknown resources return 404, invalid requests return 400, rejected changes return 422, and decoded POST bodies longer than 8,000,000 characters return 413.

The production client integration point is `src/lib/commercialClient.ts`. Replace browser snapshots with requests against an authenticated shared workspace, and apply tenant and space changes together in a server-side transaction. Store known minimum guarantee rates with leases and source the trend and target from billing and budget data. [PostgreSQL mapping](../database/postgresql-schema.md#tenant-and-analytics-projections)

## Plan-linked v2 projection

Lease DTOs optionally include multi-space codes/signing IDs/immutable geometry and openingStatus. Reports expose rentable/occupied/vacant sqm, area occupancy (occupancy), occupancyUnits, readSources and fixed historicalSnapshots. Multi-space current descendants are deduplicated and each lease contributes fixed rent once. Contract area/rate are not recomputed from Geometry. See [Editor impact matrix](../EDITOR_ACCEPTANCE.md).

## Supplied reference fixture update

[Reference plans](../REFERENCE_PLANS.md) documents reference-demo-v3 coverage and fields. Floor 2 now defaults to its supplied reference; sample=blank on floor-plan/insights GET retains an explicit blank variant. Reference insight revenue allocates mock contract billing per space without double-counting multi-space leases, and prior lease history uses those same contract records. Saved v2 contracts/history and published revisions remain preserved. New reference spaces do not imply real occupancy, surveyed dimensions or verified utility data.

## Executive Dashboard resource

GET/POST /api/mock/commercial/dashboard reuses this workspace schema and adds optional transient filters. Current geometry/rent/expiry come from the same report projection; historical records are scope/year filtered and remain frozen. [Detailed contract](dashboard.md), [DB mapping](../database/dashboard-data-model.md). Existing resources are unchanged.


## Confirmed import extension (2026-12-16)

Workspace accepts optional `operationalData` from the browser ledger. Reports exposes `financialHistory` and `importedRevenue`; monthly trend and Dashboard billing/YTD replace matching space/month DEMO amounts using frozen source leases. Historical fixture snapshots and current rent estimates are unchanged. New months contain imported rows only, with missing vacancy left null. Contracts imported by the new workflow retain signing IDs/geometry and use the same directory/current report projections. See [Data Import API](data-import.md) and [accounting allocation limits](../DATA_IMPORT.md).

Projection requests omit batch receipt snapshots from operationalData.batches to avoid retransmitting audit history; only current revenue/readings and revision are needed. Invalid saved ledgers are preserved and reported instead of silently displaying a clean baseline.


## Report catalog extension

`analytics` is an additional GET/POST resource with report-specific filters and catalog. Workspace additionally accepts optional defaultRate and validated auditEntries (including Reports events and optional trusted IP context). Tenant optional ptaxMonthlyThb/tscMonthlyThb/revenueSharePct/concessionRule are preserved by the existing save model. Reports and Dashboard expose a separate complete-input billing estimate, while fixed-rent and historical reported totals retain their meanings. The per-floor area denominator now excludes common/closed space consistently with overall occupancy. [New contract](reports.md).


## Tenant workflow extension (16 December 2026)

[Lease APIs](leases.md) add 20-row pagination, transactional create/update/renew replies, related history and actual PDF metadata. The original routes above remain available. Optional fields are preserved by Import updates. Current Report/Dashboard/Viewer metrics derive Scheduled/Expired from Bangkok dates and omit future successors from current totals. Creating/status-changing a lease updates draft blocks; existing publication geometry remains immutable. Signed contract number, space and floor are fixed in the new edit form.
