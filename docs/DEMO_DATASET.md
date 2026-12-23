# Complete location demo dataset

## Current sample elevation baseline (22 December 2026)

All eight scopes and 187 active demo blocks start at 100% elevation (geometry.extrusionHeight=22); traced reference rooms no longer override height from footprint dimensions. Sample Facilities render at their existing 100% default. Viewer 100% now uses canvas.width/300 depth, equal to the previous 50%, while controls still default to 100. Full workspace JSON and executable demo SQL seed also use 22 for source/display height metadata; non-height fixture content, surveyed/illustrative distinctions, contracts and business totals are unchanged. Existing browser drafts and immutable publications/signing history are not silently replaced. In Plan history, expand DEMO sample and use Preview sample plan, then review/back up/apply and Publish to replace a saved sample with this baseline.

## Evidence and assumptions

The survey report, section 3.1.1, identifies Terminal 2's four levels plus Pier 3, 4, 5 and Bus Gate Domestic. TOR sections 4.7.1–4.7.9 and `documents/งวด 2 Mock up comply.xlsx` describe plan/tenant/contract/report/admin capabilities. The supplied text does **not** establish complete surveyed footprints, dimensions or the exact level assignment for every Pier/Bus Gate. No such assignment is represented as verified.

The application reuses one building, Terminal 2. Area scopes appear in the existing Floor selector as compatibility labels; they are not additional physical floors. Production separates level IDs and area IDs. All new geometry is **DEMO LAYOUT — not a surveyed floor plan**.

| Scope ID | Physical level used in DEMO | Area | Initial plan | Full sample |
|---|---|---|---|---|
| t2-main-f1 | Floor 1 | main | original 14 blocks/reference | original preserved |
| t2-main-f2 | Floor 2 | main | 19 traced blocks/reference; saved blanks retained | 19 traced blocks on supplied image |
| t2-main-f3 | Floor 3 | main | 55 traced blocks / two reference panels | available |
| t2-main-f4 | Floor 4 | main | 42 traced blocks/reference | available |
| t2-p3 | Floor 3, unverified assignment | Pier 3 | 15 traced blocks/reference | available |
| t2-p4 | Floor 3, unverified assignment | Pier 4 | 16 traced blocks/reference | available |
| t2-p5 | Floor 3, unverified assignment | Pier 5 | 21 traced blocks/reference | available |
| t2-bus | Floor 1, unverified assignment | Bus Gate Domestic | 5 illustrative blocks | available |

The file [location catalog](../data/seed/location-catalog.json) owns stable scope/level/area IDs. Administrative masters include these scopes, and both plan/insights GET endpoints support them. Unknown locations return 404; Floor 2 returns the supplied reference by default; ?sample=blank returns empty collections.

## Dataset and relationships

Regenerate with `node scripts/generate-demo-seed.mjs` using the installed TypeScript dependency. Outputs:

- [full-demo-workspace.json](../data/seed/full-demo-workspace.json): 8 full sample scopes, 187 current blocks, 45 lease records, stable IDs, signing snapshots and 12 monthly snapshots per scope.
- [demo-seed.sql](database/demo-seed.sql): deterministic UUID mapping and insert-only seed operations. API IDs are retained in external/source keys. Seed is for a disposable DEMO database after schema/migration review, not a production install.
- [legacy-lease-snapshot.json](../data/seed/legacy-lease-snapshot.json): frozen baseline lease inputs for historical scenarios. Regeneration is an explicit developer operation; user edits never rewrite it.

Spaces → stable IDs/code → lease signing references → current descendants. Photos use the existing locally bundled catalog and existing source/license attribution. Existing `/api/mock/space-operations/fixtures?scenario=before|merged|restored|resplit` supplies lineage scenarios. Full sample spaces reserve distinct codes across locations; lineage fixture codes remain a separate isolated scenario.

## Scenario matrix

| Case | Location/source |
|---|---|
| Blank plan/no image | Saved/custom blank plans or Floor 2 ?sample=blank |
| Supplied image, rectangles and traced polygons | Floor 2/3/4 and Pier 3/4/5; original Bus Gate retains its schematic |
| Commercial zone categories | Illustrative assignments across the dataset; source drawings do not verify zoning |
| Occupied/Vacant/On Process, locked space | New sample scopes |
| Active/Expiring/Pending/Expired; open/not-open | New scope leases and prior expired lease |
| Multi-space contract counted once | First lease in each new scope, spaces 1 and 5 |
| Adjacent Merge candidates | First two Floor 3 west rectangles, subject to Unlock |
| Restore exact old IDs/new split IDs | Isolated lineage fixtures |
| 30/60/90 expiry tiers | End dates 3 January, 2 February and 4 March 2027, fixed reference 14 December 2026; Pending is excluded from active expiry exposure |
| 12-month vacancy/billed/paid/sales snapshots | December 2025–November 2026, fixed baseline geometry and effective lease dates |

Historical snapshots preserve baseline `spaceStates` and `contractIds`. Billed values are simulated fixed rent totals of applicable fixture leases; paid is an explicitly synthetic 95% and sales 5× billed. They are not evidence of actual sales/payments. Pending/not-open leases do not earn billed rent. Financial formulas beyond fixed rent await business confirmation.

## Installation and preservation

New scopes appear through fallback fixtures without deleting existing scoped documents. Existing local plans win. Open **Plan history & validation → DEMO sample → Preview sample plan** to inspect the current location. Back up & apply downloads its old plan first, checks identities/history, applies the sample to that location and adds only missing sample lease IDs. Floor 2 now uses its reference on fresh workspaces; existing blank drafts remain unchanged. Reapplying does not duplicate leases or replace other floors. [Reference plans](REFERENCE_PLANS.md) describes source mapping, drawing metadata, preserved v2 contracts/history and migration 003. The full JSON can be downloaded/copied for inspection; it is not a plan-only Import JSON file.

To recover a replaced plan, import the downloaded plan JSON after reviewing history/identity compatibility. Tenant/admin storage was not cleared; complete browser workspace recovery needs separately preserved tenant/admin data. Do not use Reset as a blanket dataset installer.

Custom saved plans take precedence: sample leases are only supplied where their signing identities exist in the current plan or retained lineage. They are not injected into an unrelated custom layout. New dataset scopes carry meta.datasetId; frozen report snapshots use that provenance. Main revenue charts sum scoped historical billed snapshots, and retain the older independent Floor 1 chart only as legacyTrend. No target or fiscal-year rule is invented.
