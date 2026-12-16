# Executive Dashboard

Open `/dashboard` or **Dashboard** in the shared sticky navigation. The Editor remains at `/`. The page follows the supplied reference: compact filter strip, four indicators, three opening-status forecast cards, revenue line chart, Zone master bar colors, vacancy snapshot tiles and contract expiry cards. The existing `#03a9f4` chrome and DEMO DATA labels remain. Desktop uses two chart columns; phone layouts stack cards and keep the shared navigation available.

## Shared data and updates

The page uses the existing commercial workspace adapter and [Dashboard API](api/dashboard.md). Current geometry follows the same effective-publication projection as Viewer/Reports; unversioned scopes remain labelled legacy-preview. Tenants/lease edits update current rent, occupancy and alerts. Publish/Merge/Split changes update current inventory while retained signing codes resolve to current descendants. Each lease contributes rent and expiry once even if it covers several spaces. Zone colors come from the current Admin master. Same-tab workspace events, cross-tab storage events and window focus refresh data; pending requests are aborted when filters/source change.

Default scope is Terminal 2's four main floors (130 demo spaces). Pier/Bus Gate are separate area scopes and are excluded from this default to avoid implying a verified physical union. **All Locations + Pier / Bus Gate** includes the existing 187-space demo catalog. Specific floors/areas and other registered buildings can be selected. Existing browser drafts, contracts and history are not reset by visiting this page.

## Indicators and scope

| Indicator | Source / rule |
|---|---|
| Occupancy | Occupied rentable sqm / all selected rentable sqm; derived from the shared report's current space/lease projection. Common/closed areas are excluded. |
| Recorded Revenue (YTD) | Sum of available completed-month `billedThb` snapshots in the selected calendar year through asOf. Not a full-year forecast or an approved fiscal-year policy. |
| Average rental rate | Current Active/Expiring fixed rent divided by their signing contract area; null when no eligible area. It does not use edited geometric area as contractual area. |
| Expiring contracts | Active/Expiring linked leases with 0–90 days left, counted once. Exclusive bands: 0–30, 31–60, 61–90. Pending/Expired are not expiry exposure. |
| Forecast | Signing area × rental rate for linked non-Expired contracts (includes Pending pipeline). Fixed-rent estimate only. |
| Opened stores | Forecast contracts explicitly marked `openingStatus=open`, excluding Pending. |
| Not opened / on process | Forecast contracts marked not-open or Pending. |
| Unspecified opening status | Remaining forecast contracts; their count/amount is explicitly shown and included in Total. Active alone is not evidence a store is open. |
| Space by zoning | Counts of current selected rentable spaces; custom zones and Admin colors are supported. |
| Active expiry card | Active/Expiring linked contracts outside the 0–90 day bands (or without a usable date). Pending and Expired totals are shown separately. |
| Vacancy tiles | Historical quarter averages / individual last-quarter months from known snapshots, with coverage. Current vacant sqm/units and On Process sqm are separate. |

The reference image's numbers are not hard-coded. Existing data has minimum-guarantee rates for some leases, but lacks confirmed revenue-share/MAX billing terms. The page therefore labels Forecast as a **fixed-rent estimate** rather than applying an invented billing formula. No unknown opening status, sales, dates, missing billing months or percentage growth is fabricated.

Search, zoning, space status and contract status filter **current** indicators, forecasts, zoning and alerts. Search matches current code/name and the mapped tenant's name/shop/contract/signing aliases. Rent/forecast filtering is contract-based: a selected part of a multi-space lease includes that lease once, not a prorated new contract. Totals across overlapping filters are consequently not additive.

Historical revenue/vacancy panels and Revenue YTD use **Building, Floor and Revenue Year only**, visibly disclosed on the page and in `historicalFilterScope`. Historical snapshots are frozen; editing today's geometry/lease amount does not rewrite prior billing. Missing months are null and shown as **—**, not invented zero revenue; point tooltips disclose available/expected scope coverage. The current fixture has December 2025–November 2026 records, so December 2026 is missing. Partial source coverage must not be read as a complete portfolio accounting ledger.

## Integration and verification

- [API contract and examples](api/dashboard.md)
- [Database mappings and production queries](database/dashboard-data-model.md)
- [Generated response example](../data/seed/dashboard-example.json), reproduced by `npm run seed:demo` with the dataset's fixed asOf (the live UI/API uses the current Bangkok date unless supplied in a POST workspace).
- Unit tests reconcile Dashboard with Reports, multi-space contracts, pending/unknown opening states, empty filters, rate edits, Merge and immutable historical amounts.
- Browser tests exercise GET/POST/error contracts, desktop/mobile layout, shared navigation, filters and an actual tenant addition through Tenants followed by updated Dashboard values. Verification results are recorded in [the change log](CHANGELOG.md).

Dashboard is read-only. It adds no persisted KPI/filter state and does not connect a real backend or database. The existing real-mode URL adapter will target `/api/v1/commercial/dashboard` once that backend contract is implemented.


## Confirmed imported revenue (2026-12-16)

Recorded Revenue/YTD and revenue trend also read the browser operational ledger via the shared commercial API. Matching source space/month amounts replace frozen baseline billing allocations; new months contain imported records only. Vacancy retains original snapshots and unknown months remain null. The current fixed-rent forecast still derives from contracts, not reported revenue. [Data Import source/coverage rules](DATA_IMPORT.md).


## Contract billing coverage

The fixed-rent forecast remains unchanged. `billingEstimate` adds current month, complete contract count, expected count, known subtotal and complete total (null if inputs are missing). It shares explicit signed PTAX/TSC/concession rules and eligible imported sales with Reports. The UI discloses coverage and links to the financial comparison. Report links now carry Building/Floor/Year and select the correct catalog report. [Report calculation rules](REPORTS.md).


## Lease renewals

Shared effective-date rules exclude future successor terms from current earnings/forecast/occupancy and select the successor once its term starts. Original lease and imported revenue references remain intact. [Tenant workflow and data boundary](TENANTS.md).
