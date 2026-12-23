# Editor API v2 contracts

## Uniform Viewer height compatibility (22 December 2026)

Existing plan reads and POST /api/mock/plans/commands retain blocks[].geometry.extrusionHeight in drafts, versions, publications, Restore, JSON exchange and Merge/Split snapshots. No endpoint or DTO field is added. Seed/new blocks remain 22 (100%); the Editor now edits that value through 0–300% number/slider controls. Legacy custom values are retained until explicitly edited. Viewer renders uniform defaults regardless of footprint size. Height does not change the footprint or commercial metrics, and draft height edits do not replace an effective publication.

Default sample geometry fragment for a 100% roof (22), with its fixed footprint unchanged:

```json
{"type":"rectangle","x":100,"y":200,"width":120,"height":80,"rotation":0,"points":[],"cornerRadius":24,"extrusionHeight":22}
```

All eight generated sample scopes now return default height 22, including traced reference rooms. The exported mock workspace JSON and SQL seed use the same baseline. Current 100% is rendered at canvas.width/300 depth (previous 50%); labels/DTO values do not change. Custom 150% saves 33, Flat uses 0 and 300% uses 66. Submit the fragment inside a complete valid DocumentData block, not as a standalone command. Existing validation rejects negative heights. Percentages are presentation values, not physical/AR survey units. Facility elevationPct remains separate and uses the same shared depth at 100%. Existing browser-saved drafts and immutable snapshots are not auto-rewritten. [DB mapping](../database/editor-data-model.md).

## Runtime boundary

`NEXT_PUBLIC_API_MODE=mock` is default. `NEXT_PUBLIC_API_MODE=real` requires `NEXT_PUBLIC_API_BASE_URL` ending in `/api/v1`. Plan lookup, commercial resources and plan commands use the shared URL adapter. The existing insights/space-operation scenario mocks remain explicit demo tools. No production API/authentication/database is implemented by changing this variable.

Mock plan commands are stateless HTTP evaluations of a browser-owned snapshot. Browser persistence commits returned state locally under a writer lock. The real backend must load previous revisions, reservations, contracts and history from trusted storage and apply authorization, CAS update and audit in a single database transaction. It must not trust browser-supplied prior state or actor. The real gateway omits those mock-only context fields. Requests carry an expected revision and optional idempotency key.

## Endpoints

| Method/path | Contract |
|---|---|
| GET `/api/mock/locations` | `{demo:true,schemaVersion:2,locations:[...]}`; includes level/area assumptions |
| GET `/api/mock/floor-plans/{buildingId}/{floorId}` | Existing plan-document contract, now all catalog scopes. Floor 2 reference by default; `?sample=blank` opts into an empty fixture |
| GET `/api/mock/floor-plan/spaces?...` | Existing photo/utility/history schema for every scope. Floor 2 reference insights by default; `sample=blank` gives empty insights |
| POST `/api/mock/plans/commands` | Validate/calculate save, compare, version or publish from submitted browser context |

Commands: `save`, `validate`, `compare`, `version`, `publish`, `versions`, `detail`, `restore`, `published`. History reads are snapshot-based mock evaluations; `versionId` selects detail/restore, `page` starts at 1 and `pageSize` is 1–100. Restore returns a new retained-history snapshot/version. Published selects the latest effective publication using the supplied business date. Payload:

```json
{
  "command":"publish",
  "plan":"<DocumentData v2>",
  "previous":"<previous saved DocumentData or null; MOCK ONLY>",
  "expectedRevision":3,
  "versions":{"schemaVersion":1,"versions":[],"operations":{}},
  "reason":"Reviewed kiosk boundaries",
  "operationId":"client-generated-unique-key",
  "effectiveDate":"2026-12-14",
  "reservedCodes":[],
  "signedCodes":[]
}
```

The strings standing for documents above are placeholders, not valid requests. Real requests submit document objects. Headers: `Content-Type: application/json`, `If-Match: "draft-3"`, and `Idempotency-Key` when supplied. Expected revision is a nonnegative integer. Version/publish requires reason and operation key. Identical version/publish retries are deduplicated; a reused key with a different snapshot/reason/date is rejected. Real backend receipts must hash the canonical request and atomically persist the response.

Response: `{demo:true,schemaVersion:2,plan,versions,issues,diff,requestId}`. `issues` contains code, message and optional internal spaceId. Diff has added/removed/changed codes. Save permits correcting legacy issues, but does not introduce new ones. Publish requires complete valid geometry. Locked/signed references and cross-floor reservations are checked. Revision token increments on committed browser saves, not on validation-only calls. Headers are no-store; snapshot ETag represents expected input revision, not an authoritative shared server revision.

Errors: 400 INVALID_REQUEST with field issues, 409 REVISION_CONFLICT, 413 PAYLOAD_TOO_LARGE, 422 INVALID_PLAN_CHANGE. Real API must additionally return 401/403 based on actual sessions/scopes; demo endpoints do not pretend to authorize users. Request IDs contain no secrets.

## Persistence and version actions

Drafts retain existing location keys. `meta.revision` is a browser CAS token. `dmk-plan-versions-v2:{buildingSlug}:{floorSlug}` stores immutable application snapshots, reasons/effective dates and operation receipts. The UI uses repository operations against this browser history. The command endpoint also evaluates version list/detail/compare/restore/published from a submitted mock snapshot; it is not an authoritative shared HTTP history store. Production should provide scope-based history/list/detail/restore/published endpoints and private asset upload/download authorization before enabling real mode. Restoration creates a new version and keeps lineage/reservations.

Production document persistence must split image bytes into immutable private objects. Current local snapshots may contain embedded image data; quota failures are reported without discarding saved drafts. Mock endpoints are for local demo/testing, not untrusted public deployment. Geometry, array and request-size limits do not replace server rate limits or object-storage scanning.

## Related contracts

Commercial lease DTO adds optional `spaceId`, `spaceCodes`, `signingSpaceIds`, `signingGeometry`, `openingStatus`. Primary signing `spaceCode` remains backward compatible. Reports expose area/unit occupancy separately, per-space geometry/rentable areas, publication sources and fixed historical demo snapshots. Historical arrays are not recomputed from browser edits.

See [workflow](../EDITOR_WORKFLOW.md), [dataset](../DEMO_DATASET.md), [data model](../database/editor-data-model.md).

`meta.datasetId` identifies the source DEMO baseline used by historical reports. Main revenue charts aggregate included scopes' frozen billed snapshots for December 2025–November 2026, not the old independent Floor 1 trend. `legacyTrend` retains that old fixture separately. There is no approved target, so trendTargetThb is null; calendar-YTD labels are explicitly DEMO, not an approved fiscal-year policy.

## Supplied reference fixture update

[Reference plans](../REFERENCE_PLANS.md) documents reference-demo-v3 coverage and fields. Floor 2 now defaults to its supplied reference; sample=blank on floor-plan/insights GET retains an explicit blank variant. Reference insight revenue allocates mock contract billing per space without double-counting multi-space leases, and prior lease history uses those same contract records. Saved v2 contracts/history and published revisions remain preserved. New reference spaces do not imply real occupancy, surveyed dimensions or verified utility data.

## History UI reliability update (15 December 2026)

Validate plan now invokes the existing command=validate endpoint with the current draft, previous=null, expectedRevision=0 and an empty mock history, after local global-ID preflight. Validation does not save. Create/Publish uses existing version/publish commands; a restored, history-reconciled candidate is committed through command=version so the draft and appended snapshot use the same repository commit/rollback. Failed HTTP/domain writes are surfaced, not masked or applied to the visible Editor. The UI does not claim a shared authoritative server history.

No endpoint, persisted payload field or response schema is added. Operation IDs can be 32-character random hex values from getRandomValues; randomUUID is not required. Existing reason/effectiveDate/revision/idempotency fields remain unchanged. Saved browser history is checked against the existing versionsSchema and location before use; malformed data is retained for raw JSON export and blocks history writes. Input/working/error/empty states and readable compare/restore UI are documented in [the workflow](../EDITOR_WORKFLOW.md).

The shared DEMO audit writer also uses the existing getRandomValues ID helper, so creating a version does not fail while preparing its audit entry when randomUUID is unavailable. Browser audit IDs remain opaque strings in the existing DTO; the production backend remains responsible for authoritative database IDs/actors. No audit field or SQL column is added.

## Facility shape extension

The existing plan command schema accepts optional facilities[].shape and custom type/icon. Save, validate, publish, snapshots, Restore and JSON exchange preserve normalized geometry/style/provenance. Raster tracing stays client-side and has no new HTTP endpoint. [Complete shape fields and mock example](facility-shapes.md).
