# Report & Analytics catalog

Updated 2026-12-23. Open `/reports`; the cyan shared header/navigation and the report title/period/export bar stay pinned together while the report body scrolls. The export bar stays directly below navigation on desktop and mobile. The desktop report menu uses the measured combined header height so it remains below the toolbar after resizing or switching TH/EN. Print/PDF hides the pinned header and controls. A searchable/collapsible desktop report menu and mobile report selector replace the former long page of anchored sections. Existing historical/signing references and browser DEMO persistence remain supported.

## Source review and coverage

Reviewed [TOR](documents/TOR.pdf) §§4.7.2–4.7.6 and §4.7.8, the supplied survey report (especially §§3.2.1–3.3.3, PDF pages 6–7), design/development/testing documents, and `งวด 2 Mock up comply.xlsx` in [documents](documents/). The survey specifies fixed rent plus PTAX/TSC and a concession governed by each lease; it describes choosing the greater of share and minimum for contracts with that rule. It does **not** establish a universal PTAX/TSC tax rate, tenant percentage or historical invoice breakdown. User screenshots guide layout and report navigation, not authoritative figures.

| Report | Requirement / source | Implemented data |
| --- | --- | --- |
| Executive Overview | TOR 4.7.4.1 | Recorded monthly revenue, current fixed rate/area occupancy, expiry exposure, zoning, contract directory |
| 12M Revenue & Forecast | TOR 4.7.4.2(1) | Recorded scope/month billing with source coverage; current opened/pipeline/unknown-opening fixed-rent forecast; current financial estimate where complete |
| Zoning & Tenant | Survey 3.3.1; TOR 4.7.2 | Logo, shop, legal tenant/contact, zoning, signing/current IDs, contract/term/status, signing area, fixed/minimum rates |
| Rent vs. % Rev Share | Survey 3.2.1 | Explicit lease rule, PTAX/TSC, eligible imported sales, share/minimum, applied rule and complete-input estimate |
| Occupancy Rate | TOR 4.7.4.2(2) | Current effective published geometry, rentable/occupied/on-process/vacant areas and units, main/Pier/Bus scopes |
| Vacant Space & 12M Trend | TOR 4.7.4.2(2) | Frozen vacancy snapshots with missing coverage; current vacant/pipeline list; admin default-rate opportunity assumption |
| Expiring 30/60/90d | TOR 4.7.4.2(3), survey 3.2.2 | Exclusive inclusive-edge bands 0–30,31–60,61–90; fixed exposure and separate calculated estimate |
| Space & Tenant History | TOR 4.7.3.3 | Signing/current IDs, preserved contracts and Merge/Split actor/date/reason, known comparable rates/uplift |
| Audit Log (90+ Days) | TOR 4.7.8 | Actual local events; 30/90/all retained date ranges, user/module/action/target/details; no fabricated IP |
| Utility Meter Readings | Additional report from existing API/import fields | Original/current IDs, latest/history readings, cumulative delta where known, no fabricated utility bill |
| Data Quality & Coverage | Additional completeness/reconciliation view; TOR 4.7.6 | Missing financial inputs, unmapped contracts, missing/partial monthly source coverage, skipped import counts and audit limitations |

The mandatory revenue/space/expiry families and requested history/audit views are available. Trusted authenticated actor/IP, guaranteed 90-day secure retention, historical invoice line items and approved production accounting rules are **not** implied by a working demo screen. No old report source or retained contract is deleted.

## Navigation, filters and export

- Desktop: Find report, collapse menu, select a report. Phone/tablet: Choose report. Each selection has a URL such as `/reports?report=concession&building=Terminal+2&floor=Floor+1&year=2026`. Refresh/back and former anchors (`#occupancy`, `#monthly-revenue`, `#contract-history`, `#revenue-detail`) are recognized.
- Building/floor filters include main floors, individual Pier scopes and Bus Gate. Floor labels remain the documented DEMO assumptions. Current rows filter by query/zone/status where applicable. Audit is a system-wide log and does not guess a floor from free-text targets.
- Recorded history is filterable by Building/Floor/Year/Quarter or trailing calendar window. Search/zone filters apply to current contract/space indicators, not frozen aggregate historical records; the basis is stated on screen. Calendar YTD is explicit; Thai fiscal-year definitions are not assumed.
- Calculation month selects which imported sales to compare against **current signed terms**. This comparison is an estimate, not a historical invoice. A future production service must use immutable invoice lines/effective terms for historical charge breakdowns.
- Excel downloads a genuine `.xlsx` with typed numbers, text IDs and filter/source metadata. CSV remains available and uses existing formula-injection protection. Exports reflect the active filters and report. PDF uses the browser print dialog / Save as PDF, with a print layout that hides controls/menu and repeats table headers.
- Report view and export requests append local audit events; changing filters does not mutate business records. A print request log does not prove the user saved a PDF.

## New financial fields and calculations

Tenant records gain optional `ptaxMonthlyThb`, `tscMonthlyThb`, `revenueSharePct` and `concessionRule`. The Tenant edit form and standard Tenants_Contracts import provide the same fields. Old saved records remain unknown; they are not backfilled with invented zeroes. A few **new-browser seed** contracts explicitly demonstrate terms. Existing saved contracts are not silently overwritten.

`fixedRent = signingAreaSqm × rentalRate`. Add signed monthly PTAX/TSC, then apply exactly the selected rule:

| Rule | Concession component |
| --- | --- |
| fixed-only | 0 |
| share-only | eligible monthly gross sales × revenue share % |
| minimum-only | signing area × minimum guarantee / sqm |
| max-share-minimum | MAX(revenue share amount, minimum guarantee amount) |

All required inputs must be supplied. Unknown is `null` in projection output and `—` in UI/exports; zero remains a valid explicit zero. Revenue share is 0–100%; monthly amounts are nonnegative with two decimals. Missing sales cannot be replaced with billed revenue or a multiple of rent. Sales come from the selected-month operational import, are matched to the signing space and contract/location/date, and require all signing-space contributions for multi-space leases. Ambiguous unreferenced sales are not counted in several overlapping contracts.

Calculated complete-contract totals, known subtotals and coverage counts are separate. A partial known subtotal is not labeled a complete forecast. Dashboard retains its existing fixed-rent forecast and adds the same billing estimate/coverage. Viewer contract details display the new signed fields. Reported revenue, receipts and gross sales remain reported values; changing a rate or PTAX does not restate a prior source invoice/snapshot.

## Space, history and source semantics

One financial row represents one signing lease even after several current descendants exist. Signing geometry/area and original references remain intact. Space views use effective published geometry, falling back to the existing clearly labeled legacy preview when no publication exists. Draft changes do not replace published geometry until published. Common/closed space is excluded from rentable occupancy denominators. Area and unit occupancy are distinct.

Vacant-since dates are currently unknown; the report does not invent days from plan timestamps. Opportunity is an **admin default fixed-rate assumption** (rentable area × default rate), not a contract guarantee or actual loss. Pipeline appears separately from vacant opportunity. Prior rate uplift is shown only for known comparable signing/current rates; an old total rent is not divided by today's changed area.

Historical revenue uses the same frozen-baseline/confirmed-import precedence as Dashboard. Imported source IDs and records survive Merge/Split. A new period with partial imported records does not become a full-building accounting total. Missing occupancy months remain unknown. Utility readings retain original meter identity/history and link to current descendants without fabricating surveyed routes or tariffs.

## Technical boundaries

[API contract](api/reports.md), [database mapping/migration](database/report-data-model.md), [report catalog](../src/lib/reportCatalog.ts), [projection](../src/lib/commercialAnalytics.ts), [calculation](../src/lib/leaseFinance.ts).

This remains a browser-local DEMO backed by stateless mock HTTP projections. No DB/backend is connected. Production requires authenticated RBAC, trusted IP/proxy policy, authoritative snapshots, invoice/effective-term history, transaction/audit/retention controls and source allocation rules. Existing architecture/stack and browser persistence are retained.


## Menu scrollbar

The desktop report sidebar uses a 6px rounded scrollbar with a transparent track. The thumb is hidden at rest and becomes a soft blue-grey on hover or keyboard focus within the menu, with a stronger tint when dragging/hovering the thumb. A stable gutter prevents label movement. Touch-only pointers retain a subtle visible thumb; forced-colors mode uses system colors for accessibility. Scrolling by wheel, trackpad and keyboard remains available. This is a presentation-only change; API and database contracts are unchanged.


## Lease renewal projection

Current finance/occupancy/forecast exclude future successor terms and ended contracts using the shared Bangkok effective-date lifecycle. A future Active term is Scheduled; standalone Pending fit-out can remain pipeline. New signing party snapshots and original Space IDs are retained by renewal; recorded past billing/imports are not restated. [Tenant workflows](TENANTS.md).


## Admin report scopes

Admin Role/User configuration enumerates the same eleven report IDs from reportCatalog.ts. User overrides narrow role scopes in the effective-access mock. Current report browsing remains under local Demo Admin; production must apply authenticated access to every report read/export. [Admin API](api/admin.md).
