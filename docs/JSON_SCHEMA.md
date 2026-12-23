# JSON document

## Interface language preference

`localStorage["dmk-language-v1"]` stores the plain string `en` or `th`, default `en`. It is separate from all plan, tenant, Admin and operational JSON. TH/EN changes website UI only; displayed and stored business strings, statuses, dates, numbers, currency and API payloads stay original. No database migration is needed. Cross-tab changes synchronize UI; blocked storage permits in-memory switching. [Language workflow and data boundaries](LANGUAGE.md).

## Multi-floor demo documents

The Floor Plan Editor stores each building and floor as a separate browser-local document. The existing Terminal 2 Floor 1 seed remains intact. Terminal 2 Floor 2 now defaults to its supplied reference and 19 blocks. Explicit sample=blank or a saved custom blank draft retains a 1040 x 650 grid-enabled empty canvas. Saving a draft on one floor does not replace another floor's document or uploaded image.

The original localStorage document is associated with the location in its metadata. A save to a different floor first preserves that document and its legacy IndexedDB image under the original location. The Editor reopens the most recently saved location.

Local tenant and lease records can include a `location` object with `building` and `floor`. Older records without that object belong to Terminal 2 Floor 1. Viewer actions use the selected location. Tenant Directory filters by terminal. Reports calculates the overview and contract history across saved floors, and the detail table defaults to Terminal 2 Floor 1. [Commercial mock payloads](api/commercial-workspace.md)

Lease records can include `minGuaranteeRate`, an optional nonnegative number in THB per m². For example, `"minGuaranteeRate": 1450` records a rate of 1,450 THB/m². Older records may omit the field. The dashboard leaves those rates blank and excludes them from the minimum guarantee average.

The Tenant Directory mock projects `photoId` and optional billing information alongside the lease row. The photo catalog is shared with the floor plan fixtures. Sample deposits, invoices, and certificate validity come from `data/seed/lease-billing.json` and match both the lease record ID and its contract number. These fields are supplied by the API response. [Directory fields](api/commercial-workspace.md#directory-image-and-billing-fields)

Space ID (`blocks[].spaceCode`) is unique across all buildings and floors in the browser workspace. Editor validation trims surrounding whitespace and compares without regard to letter case. Drawing, duplication, and splitting skip IDs already in use. JSON imports and saves reject conflicting IDs. Preexisting conflicts remain visible for correction in the Editor.

## Browser storage

| Storage | Key or store | Data |
| --- | --- | --- |
| localStorage | `dmk-floorplan-document-v1:{buildingId}:{floorId}` | Plan and Merge / Split snapshots, with background metadata |
| localStorage | `dmk-floorplan-document-v1`, `dmk-floorplan-active-location-v1` | Legacy-compatible copy and the Editor's last saved location |
| IndexedDB | `dmk-floorplan-assets` database, `images` store | Background images keyed by `background:dmk-floorplan-document-v1:{buildingId}:{floorId}`. Legacy images may use `current`. |
| localStorage | `dmk-tenants-v1` | Demo tenant and lease records, including optional embedded WebP logos |
| localStorage | `dmk-admin-v1` | Preferences, user and role records, zone defaults, alert rules, terminals, buildings, and registered floors |
| localStorage | `dmk-audit-v1` | Saved Admin, Editor, and tenant changes with an actor, timestamp, action, target, and optional details |

Storage belongs to the current browser profile and origin. Plan JSON export bundles plan data and its background. It does not include tenant records, logos, or workspace settings.

## Space changes and contract references

Plans may include `spaceChanges`. A Merge/Split entry stores `id`, `kind`, UTC `occurredAt`, `actor`, `reason`, and full `before` and `after` arrays of space snapshots. `blocks` holds the current active geometry. Historical codes stay reserved. An exact restoration records `restoresMergeId`, and undo marks affected history as `reverted` while retaining the snapshots. Saved history is retained on save and JSON export. Reset is unavailable on a floor containing this history.

Contracts linked to a space recorded in those events retain the signing code and are protected from removal in the Tenant directory.

The signing code in a local tenant record is `spaceCode`. The contract-history response presents it as `contractSpaceId` and derives `currentSpaceIds` and `history` from the current plan and its events. A split can yield multiple current IDs. The derived list is separate from the original record. [Space operations mock API](api/space-operations.md)

## Plan payload

The optional `facilities` array contains 2D amenity markers and marked areas. Each item stores `id`, `type`, `iconType`, `name`, `floorId`, position, size, rotation, label visibility, and details. Escalator directions, restroom symbols, and exit variants are encoded in `iconType`. ATMs can also include `bank`. When present, `boundary.points` and `boundary.icon` use coordinates from 0 to 1 relative to the object's width and height. This keeps the boundary and symbol aligned when the object is resized.

The optional `canvas` object records the drawing width and height in pixels. The bundled Terminal 2 drawing uses 6160 × 2784. Layouts saved before this field was added use the original 1040 × 650 canvas. New backgrounds set `keepAspect` to fit the image around the canvas center. Existing backgrounds without this field keep their original placement.

Uploaded backgrounds may include `background.realSizeM` with `width` and `height` (floor length), both in metres. A hand-drawn background uses `outline.points` (a closed polygon in plan coordinates) and optional `outline.realSizeM` instead. Real dimensions resize only the image or outline at 10 plan units per metre. The image uses its existing position anchor, and the outline keeps the upper-left corner of its bounds fixed. A single supplied dimension preserves the current proportions. The grid stays aligned to plan coordinates, clipped to the resized surface. At scale 1:100 each cell covers 1 m, at scale 1:1000 each covers 10 m, and zoom only changes the on-screen projection. The settings object retains `gridSize` for compatibility with older files.

Exported JSON has `meta`, `background`, `blocks`, and `settings`. The optional fields are `canvas`, `outline`, `facilities`, and `spaceChanges`. `meta` carries project, building, floor, version, demo publish flag and update time. `background` is nullable and contains image metadata plus an embedded data URL in portable exports. Each block has an internal `id`, business-facing `spaceCode`, zoning, status, geometry, style, visibility, lock flag, notes and tags. Geometry uses `type`, position, positive dimensions, rotation in degrees, points, corner radius, and extrusion height. Polygon and curve points are local to the block and require at least three anchors. Curve points can include `inX`, `inY`, `outX`, and `outY` Bézier controls. Zod validates imports and saved plans.

`blocks[].zoning` is a trimmed name of 1–80 characters. Saved blocks and historical snapshots keep their zone name and colors. Changing a zone in the Editor writes the selected master name, fill, and border into that block. [Zone master settings](ADMIN.md)

## Floor Plan Viewer mock API

`GET /api/mock/floor-plan/spaces` serves the version 1 demo fixture from [floor-plan-insights.json](../data/seed/floor-plan-insights.json). The response includes `demo: true` and `currency: "THB"`. Geometry, editing state, and current tenant records use the existing browser storage.

| Data | Fields and suggested database keys |
| --- | --- |
| Space insights | `spaceId` references the internal space `id`, which can also be recovered from historical snapshots. Optional `photoId` selects a storefront image. |
| Photos | `photos` is keyed by photo ID with `url`, `alt`, `author`, `sourceUrl`, `license`, and `licenseUrl`. `photoByZoning` supplies a sample image when the space has no assigned photo. |
| Monthly revenue | One row per `spaceId` and `period` (`YYYY-MM`). `amountThb` is an aggregate in baht. Empty arrays mean no sample data. |
| Utility systems | `utility` is nullable. Layout dimensions are `widthM` and `lengthM`. Each system has a `kind`, unique reference within the space, name, status, nullable reading and unit, and a diagram route using normalized 0–100 coordinates. |
| Lease history | One row per `leaseHistory[].id` and `spaceId`, with tenant name, contract number, ISO dates, and `monthlyRentThb`. |

The two example photos are locally cached 960px Wikimedia Commons thumbnails for [The Coffee Bean at LAX](https://commons.wikimedia.org/wiki/File:The_Coffee_Bean_LAX_Airport.jpg) and [duty-free storefronts at Changi](https://commons.wikimedia.org/wiki/File:Changi_airport_T1_transit_area_2.jpg). The viewer crops them to fit the preview and displays the original source and license credit.

## Additive v2 fields

Existing numeric geometry retains 10 plan units/metre. Optional schemaVersion, meta.locationId/revision/readSource, boundary.points, retiredSpaces and block usage/rentableAreaSqm/lifecycle are validated and persisted. Lease DTOs add optional multi-space/signing snapshot/opening fields. Version history uses dmk-plan-versions-v2:{buildingSlug}:{floorSlug}. Published projection is separate from mutable drafts. See [data dictionary](database/editor-data-model.md) and [workflow](EDITOR_WORKFLOW.md).

## Supplied drawing references (current)

See [reference plan mapping](REFERENCE_PLANS.md) for the 187-space fixture, default Floor 2 reference, original Floor 1/Bus Gate preservation, uncalibrated display coordinates and safe updates to existing drafts. Optional blocks[].drawingCode, drawingAreaSqm and sourceDrawingId are validated, exported and retained in signing/history snapshots. New Merge/Split results and duplicates clear copied drawing identity; exact restoration restores it.


## Operational import ledger (2026-12-16)

`dmk-operational-data-v1` stores schemaVersion=1, revision, revenue[], meters[], batches[]. Batch receipts retain per-row validation messages and before/after snapshots, without raw source file bytes. Existing tenant, plan and audit keys are journaled together during confirmation; backgrounds and published revision snapshots are preserved. See [Data Import model](database/data-import-model.md) for all fields and rollback/concurrency limits. Utility insights allow null unsurveyed dimensions, empty routes and optional readings[].


## Report financial terms

Tenant adds optional ptaxMonthlyThb/tscMonthlyThb (signed nonnegative THB/month, two decimals), revenueSharePct (0–100, two decimals), and concessionRule (fixed-only|max-share-minimum|share-only|minimum-only). Missing values remain unknown. No browser storage key changes; old saved records remain valid. Audit area supports Reports and optional ipAddress. Contract history can include original areaSqm/rentalRate/companyName when known. [Projection/DB mapping](database/report-data-model.md).


## Tenant workflow metadata and assets

Tenant schema accepts optional contactPerson/contactEmail, securityDeposit, expiryAlertDays, documents[], renewedFromId/renewalRootId/renewalReason, signingTenantName/signingShopName and timestamps. `dmk-lease-events-v1` stores byte-free before/after command receipts. IndexedDB `dmk-lease-assets`, store `pdfs`, stores uploaded PDF Blobs under metadata UUIDs. Replacement retains previous versions. Scheduled/Expired are effective read phases; future renewal terms do not duplicate current metrics. Read-only fixture historicalOnly/historicalAverageThb fields are provenance, not complete signed terms. [Fields and API](api/leases.md), [DB mapping](database/lease-data-model.md), [storage/journal boundaries](TENANTS.md).


## Admin scope and email metadata

`dmk-admin-v1` adds emailSettings and optional structured user accessScope/reportIds/importDatasets. Roles add Dashboard/Imports module grants and optional catalog scopes. Missing arrays mean inherit/catalog; explicit empty means none. Legacy role IDs/names, scopes and old module grants are retained. No new browser key is needed. [Fields and compatibility](api/admin.md), [database mapping](database/admin-data-model.md). Mock email tests append Admin audit events with sent:false and no provider request.

## Optional Facility shape

Facilities may include shape with 3-256 simple normalized points, fillColor/borderColor, opacity, source (trace/preset), showIcon and optional trace provenance (background name, natural-image pixel rect and detection settings). x/y/width/height/rotation remain world-plan geometry. Old icon/boundary records are unchanged. No raw cropped image is stored in shape. [DTO](api/facility-shapes.md) and [workflow](FACILITY_SHAPES.md).

Facility.elevationPct is optional, finite 0-300 (display-only percent). Missing values render at 100% without changing old documents; new facilities store 100. Zero is flat. Existing plan commands and versions preserve it independently of shape. It maps to map_features.style.elevationPct with no SQL migration; see database/facility-shapes-model.md.

## Uniform Viewer elevation (22 December 2026)

Blocks reuse existing nonnegative geometry.extrusionHeight; there is no new Block.elevationPct field. Seed/new values remain 22=100%, 33=150%, 66=300%, 0=flat. Editor accepts 0–300% and resets to 100%; legacy custom values remain intact unless edited. Save/version/Publish/Restore, JSON exchange and retained Merge/Split snapshots preserve the field. Viewer uses a common canvas.width/300 (current 100% equals the previous 50%) depth times saved height/22 or Facility percentage, with no footprint-size cap. Height edits affect display only, not position, dimensions, shape, area, signing identity or financial totals. These values are not surveyed physical heights. [API examples](api/editor-workflow.md) and [DB mapping](database/editor-data-model.md).
