# Get a floor plan by location

## Current mock endpoint

GET /api/mock/floor-plans/{buildingId}/{floorId}

The endpoint is used by Floor Plan Editor, Viewer and space detail when loading the selected location without a saved local draft. Admin, Tenant directory/contract/history/PDF, Dashboard, Reports and Import do not need a separate default Floor 1 request. Their all-floor inputs come from the existing browser workspace and they call their own resource APIs. Space detail still reads its actual space location; a geometry request there is intentional.

The endpoint contract and seed JSON are unchanged. The repository's missing-default-floor fallback now uses the same `demoPlan` seed metadata (`locationId`/`datasetId`) as this endpoint; existing saved drafts and publications take precedence. No HTTP response cache hides later edits. Browser workspace-change/storage/focus events rebuild resource snapshots from current records, while published projections retain their existing effective-version rules.

## Supported demo locations

| buildingId | floorId | Response |
| --- | --- | --- |
| terminal-2 | floor-1 | Seeded Floor 1 plan, including its background and 14 demo spaces |
| terminal-2 | floor-2 | 19 traced spaces on supplied reference; sample=blank explicitly requests an empty plan |
| terminal-2 | floor-3 | 55 traced spaces on two reference panels |
| terminal-2 | floor-4 | 7 illustrative spaces |
| terminal-2 | floor-3-pier-3 | 15 traced spaces, area level unverified |
| terminal-2 | floor-3-pier-4 | 16 traced spaces, area level unverified |
| terminal-2 | floor-3-pier-5 | 21 traced spaces, area level unverified |
| terminal-2 | floor-1-bus-gate | 5 spaces, area level unverified |

Other locations return HTTP 404. Adding a building or floor requires an explicit fixture and catalog entry.

## Successful response

HTTP 200 returns the validated `DocumentData` JSON object directly. `meta`, `background`, `blocks`, and `settings` are required. The shared plan schema also supports optional `canvas`, `outline`, `facilities`, and `spaceChanges`. The GET route returns seed data, so changes made in the Editor do not appear in this response. [Plan JSON schema](../JSON_SCHEMA.md)

The explicit sample=blank Floor 2 response keeps the selected building and floor in meta. Its background is null, its collections are empty, and grid settings remain enabled so drawing can start immediately.

## Error response

HTTP 404 with a structured error object containing FLOOR_PLAN_NOT_FOUND and a human-readable message.

## Production contract

Recommended route after moving to Express:

GET /api/v1/buildings/{buildingId}/floors/{floorId}/plan

Recommended query parameters include revision and include=features,facilities,coordinateFrame. Use ETags or a revision identifier for cache validation. The API should return the currently published revision to viewer clients and an explicitly requested draft revision to authorized editor clients.

## Persistence

The endpoint is fixture-backed and read-only. Editor drafts, including Merge / Split history, are stored in browser localStorage by building and floor. Uploaded backgrounds are stored in IndexedDB under a related location key. Save and Publish are local operations.

## Expanded scope coverage

The table above uses the [eight-scope catalog](../DEMO_DATASET.md). Additional floor IDs are floor-3, floor-4, floor-3-pier-3, floor-3-pier-4, floor-3-pier-5 and floor-1-bus-gate. The area-to-level assignments are illustrative pending verification. Floor 2 defaults to its reference fixture; sample=blank explicitly selects the blank variant. sample=full remains compatible. Existing browser drafts always win over fallback fixtures.

Reference backgrounds, optional drawing metadata and cross-page compatibility: [Supplied reference plans](../REFERENCE_PLANS.md). Image coordinates are uncalibrated; printed drawing codes do not replace globally unique Space IDs.
