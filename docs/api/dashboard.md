# Dashboard mock API

`GET /api/mock/commercial/dashboard` returns the current seed projection. `POST /api/mock/commercial/dashboard` projects a submitted browser workspace. These stateless mocks do not save data; GET never represents another browser's edits. The UI POSTs the shared workspace used by Reports, so current saved leases and effective published geometry are reflected.

## Filters

GET accepts query parameters; POST accepts a `filters` object alongside `workspace`.

| Field | Values / default |
|---|---|
| query | Trimmed search text, max 200, default empty |
| building | Building label, max 100, default Terminal 2; empty means all |
| floor | main (default: main scopes only), all (including areas), or an exact Floor selector label |
| zoning | Exact master category, max 80; empty = all |
| spaceStatus | Empty, Occupied, Vacant, On Process |
| contractStatus | Empty, Active, Expiring, Pending, Expired |
| year | Integer 2000–2100; defaults to asOf's calendar year |

POST workspace is the existing [commercial schema](commercial-workspace.md): plans (1–100), tenants (max 10,000), expiryDays (1–365), optional ISO `asOf`. Background bytes/logos are omitted by the shared client. Limits/errors remain: 400 INVALID_REQUEST, 413 SNAPSHOT_TOO_LARGE above 2,000,000 decoded characters, 422 INVALID_CHANGE for domain failures. Unknown resource = 404 NOT_FOUND. Dashboard responses use `Cache-Control: no-store`.

Example seeded lookup:

```powershell
Invoke-RestMethod 'http://localhost:3000/api/mock/commercial/dashboard?building=Terminal%202&floor=all&year=2026'
```

Example projection of Floor 1 (no writes):

```powershell
$plan = Invoke-RestMethod 'http://localhost:3000/api/mock/floor-plans/terminal-2/floor-1'
$directory = Invoke-RestMethod 'http://localhost:3000/api/mock/commercial/tenants'
$payload = @{
  workspace = @{ plans = @($plan); tenants = @($directory.rows | ForEach-Object { $_.tenant }); expiryDays = 90; asOf = '2026-12-16' }
  filters = @{ building = 'Terminal 2'; floor = 'Floor 1'; year = 2026 }
} | ConvertTo-Json -Depth 100
Invoke-RestMethod 'http://localhost:3000/api/mock/commercial/dashboard' -Method Post -ContentType 'application/json' -Body $payload
```

## Response fields

See the complete [generated example](../../data/seed/dashboard-example.json); no separate disconnected financial fixture is used at runtime.

| Field | Meaning |
|---|---|
| demo, asOf, filters | DEMO flag, Bangkok business date and normalized filters |
| readSources | published / legacy-preview / unpublished sources of selected scopes |
| options.locations, zonings, years | Available filter choices from the submitted workspace and historical source |
| occupancy | rate (percent), occupiedSqm, rentableSqm, occupiedUnits, totalUnits; excludes common/closed |
| averageRentalRate | Area-weighted current fixed-rent rate, or null |
| monthlyFixedRentThb | Active/Expiring mapped fixed rent, once per lease |
| expiringContracts, expiry[] | Total ≤90 days and exclusive from/to/count bands |
| contracts | active outside expiry bands, pending, expired, total linked records |
| forecast.opened / notOpened / unspecified | Contract counts and amountThb buckets; the three amounts reconcile to totalThb |
| forecast.contracts, totalThb, basis | Pipeline count, fixed-rent monthly estimate and explicit formula limitation |
| revenueYtd | amountThb (nullable), recordedMonths, lastPeriod |
| vacant | Current units, areaSqm and separate inProcessSqm |
| zoning[] | name, current units, current areaSqm |
| months[] | 12 period entries; scopes/expectedScopes coverage, nullable billedThb/vacantSqm/vacantUnits |
| historicalAsOf, historicalFilterScope | Frozen-source date and explicit historical filter scope |

Building/Floor/Year select historical sources; other filters affect current indicators. Historical data never derives financial amounts from today's edited contract or geometry. Unknown opening states are not assumed open, missing months are null, and unconfirmed guarantee/revenue-share terms are not applied. [Full formulas and UI behavior](../DASHBOARD.md).

Production must load trusted workspace/publications/contracts and billing snapshots server-side, enforce RBAC and use decimal monetary arithmetic. Browser snapshots remain a DEMO integration seam. [DB mapping](../database/dashboard-data-model.md).


`billingEstimate` now contains `{month,known,expected,knownSubtotalThb,amountThb}` from explicit current lease financial terms and eligible imported sales. It is separate from `forecast` fixed-rent values and recorded YTD. `amountThb` is null unless all selected contracts are complete. See [report API](reports.md).
