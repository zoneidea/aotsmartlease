# Get floor plan storefront insights

## Current mock endpoint

GET /api/mock/floor-plan/spaces

The Floor Plan Viewer and full space details call this endpoint for storefront photos, revenue history, utility diagrams, and previous lease records. Reports use the Floor 1 fixture to enrich contract history.

## Query parameters

| Name | Required | Demo values | Description |
| --- | --- | --- | --- |
| buildingId | No | terminal-2 | Stable building identifier. Defaults to terminal-2. |
| floorId | No | floor-1, floor-2 | Stable floor identifier. Defaults to floor-1. |

## Successful response

HTTP 200. The response follows floorPlanMockSchema and contains:

- schemaVersion and demo
- buildingId and floorId
- currency
- photos, including image URL, alternative text, author, source, and license
- photoByZoning for a demo fallback image
- `spaces`, an array keyed in the client by each entry's internal `spaceId`

Floor 1 returns fixture rows from data/seed/floor-plan-insights.json. Floor 2 returns the shared demo photo catalog and its 19 reference-space insight rows (sample=blank returns spaces: []). It does not inherit Floor 1 revenue or lease data.

Each space insight can contain photoId, monthly revenue rows, a nullable utility layout with systems and normalized diagram routes, and lease-history rows with contract dates and monthly rent.

## Error response

HTTP 404 for unsupported locations, with a structured error object containing FLOOR_NOT_FOUND and a human-readable message.

## Production contract

Recommended route after moving to Express:

GET /api/v1/buildings/{buildingId}/floors/{floorId}/space-insights

Support pagination or filters if a floor contains many spaces. Return stable database IDs and use explicit relationships between spaces, occupants, media, utilities, revenue periods, and leases. Revenue and lease access should require an authorized role.

## Mock data ownership

The endpoint validates and returns the static insights fixture. Local draft edits and contracts remain in browser storage. Contract-history views can join fixture leases to their original internal space IDs, including spaces retained in Merge / Split snapshots. [Space operations and signing history](space-operations.md)

## Expanded insights coverage

Insights GET now covers all [demo catalog scopes](../DEMO_DATASET.md). New scopes have existing attributed sample photos, 12-month synthetic revenue and prior lease history. Utility remains nullable where not surveyed. Floor 2 insights use its reference dataset by default; sample=blank requests empty insights.

## Supplied reference fixture update

[Reference plans](../REFERENCE_PLANS.md) documents reference-demo-v3 coverage and fields. Floor 2 now defaults to its supplied reference; sample=blank on floor-plan/insights GET retains an explicit blank variant. Reference insight revenue allocates mock contract billing per space without double-counting multi-space leases, and prior lease history uses those same contract records. Saved v2 contracts/history and published revisions remain preserved. New reference spaces do not imply real occupancy, surveyed dimensions or verified utility data.


## Confirmed imports (2026-12-16)

POST this route with `{plan,operationalData}` to project browser import records onto a validated current plan. GET fixtures remain unchanged. Imported revenue follows lineage with documented illustrative allocations, keeping source IDs in the ledger. Utility layout width/length can be null, routes empty, systems can include readings[] with date and value. Viewer skips an unavailable surveyed diagram and shows meter history instead. [Contract](data-import.md) · [allocation and meter rules](../DATA_IMPORT.md).
