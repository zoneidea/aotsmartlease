# Supplied reference plan demo

This update uses the seven PNG drawings supplied by the user. Their pixels are copied unchanged into `public/plans/`; SHA-256 checksums and byte sizes are in [reference-plan-assets.json](../data/seed/reference-plan-assets.json). Floor 1 and Bus Gate retain their previous backgrounds, blocks and contract fixtures.

## Coverage

| Scope | Reference | Blocks |
|---|---|---:|
| Terminal 2 Floor 1 | Existing Floor 1 reference | 14 |
| Terminal 2 Floor 2 | Floor 2.png, 3157 × 1322 | 19 |
| Terminal 2 Floor 3 | Floor 3-1.png, 3156 × 1563; Floor 3-2.png, 3096 × 1392 | 55 |
| Terminal 2 Floor 4 | Floor 4.png, 2952 × 1022 | 42 |
| Pier 3 | Floor 3 - Pier 3.png, 2064 × 1147 | 15 |
| Pier 4 | Floor 3 - Pier 4.png, 2112 × 1130 | 16 |
| Pier 5 | Floor 3 - Pier 5.png, 2094 × 1040 | 21 |
| Bus Gate | Existing schematic demo; no supplied background | 5 |
| **Full workspace** | **8 scopes** | **187** |

These are selected visually traced commercial areas, not a claim that every room on the drawings has been digitized. Cropped spaces are approximate (notably the bottom-right Pier 5 unit). Zoning, tenants and prices remain DEMO assumptions. Physical level assignments for area scopes still need confirmation.

Floor 3 uses a self-contained SVG containing two **separate reference panels**, not a surveyed mosaic: west at (0,60), east at (3236,60), canvas 6332 × 1623. Overlapping drawing content is not used to assert that spaces in different scopes are the same physical property. Repeated printed codes are scoped to their source drawing. The app's Space IDs remain globally unique.

## Coordinates and area

[reference-plan-layouts.json](../data/seed/reference-plan-layouts.json) owns room rectangles/polygons, source-panel coordinates, printed codes, transcribed drawing areas and illustrative zones. One image pixel equals one **display plan unit**. The existing app conversion of 10 plan units/m is retained for compatibility, but **these images have not been calibrated to surveyed dimensions**. `background.realSizeM` is absent, no artificial containment boundary/facility locations are asserted, and Editor/Viewer show the measurement limitation. Enter independently verified background dimensions and review overlays before relying on physical measurements.

Optional block fields:

- `drawingCode`: printed label, shown on the map. It is not the unique business Space ID (`spaceCode`).
- `sourceDrawingId`: bundled source image path, e.g. `/plans/terminal-2-floor-3-west.png`.
- `drawingAreaSqm`: transcribed drawing area; unverified, absent if not supplied.
- `rentableAreaSqm`: initially the transcribed area when available; otherwise existing demo geometry conversion. It remains editable and independent of drawing/signing areas.

New Merge/Split results and duplicated spaces do not inherit a printed code or its original drawing area. Exact restoration restores the original metadata from history. Source blocks/signing snapshots remain retained.

## API and cross-page relationships

Fresh scopes use `meta.datasetId = reference-demo-v3`. Floor 2 now defaults to its supplied image and 19 spaces, superseding the earlier empty-default fixture. `?sample=full` is retained; `?sample=blank` explicitly requests the former blank Floor 2/no insights. User-created blank plans remain usable.

The same fixture functions supply Editor, Viewer, full details, directory, reports, HTTP mocks and generated JSON/SQL. Stable identities for initial sample spaces are retained. Each reference scope has four current sample leases plus one expired lease (45 lease records including original Floor 1 and Bus Gate across the full workspace). The first current lease covers spaces 1 and 5 and is billed once. Additional traced spaces are vacant demo inventory, not fabricated occupied shops.

Per-space reference-demo revenue is an allocated **simulated fixed-rent billed amount**, not real sales. Allocation totals reconcile with the floor's frozen December 2025–November 2026 billed snapshots; pending leases are excluded. Expired insight history is derived from the same mock contract records. Unknown utilities remain null. Images use the existing storefront photo catalog/attribution. No actual backend calls or database connection are introduced.

Old saved `full-demo-v2` drafts retain the original automatic lease signing snapshots and historical amounts using [demo-v2-baseline.json](../data/seed/demo-v2-baseline.json) and [historical-v2.json](../data/seed/historical-v2.json). Saved tenant records always take precedence; sample installation never updates an existing contract's signing area/geometry. Published revisions remain unchanged until the user explicitly publishes a new revision. Current reports follow the existing effective-publication rules; frozen history is not recalculated from edited geometry.

## Load an updated reference into an existing draft

1. Open the Editor and select the location.
2. Open **DEMO sample → Preview sample plan** and review the differences.
3. **Back up & apply** downloads the old plan (bundled images embedded), then saves the replacement draft with existing identity/history checks. It adds only missing sample lease IDs.
4. Review geometry and contracts; create a version/publish explicitly when appropriate. Other floors, browser data and publications are not reset. Locked shapes may need unlocking before replacement. A conflicting retained history must be reconciled rather than bypassed.

The same image-embedding export works for every bundled `/plans/` background; the Floor 3 SVG embeds both PNGs and is portable after JSON export/import. No additional runtime packages are needed.

## Database and regeneration

Run `npm run seed:demo` to rebuild the composite SVG/checksum manifest, [full workspace JSON](../data/seed/full-demo-workspace.json) (including insights) and [insert-only SQL](database/demo-seed.sql). It never connects to PostgreSQL. Historical v2 fixtures are preserved, not regenerated from current geometry.

[Migration 003](database/migrations/003_reference_drawings.sql) adds media pixel dimensions, optional drawing code/area/source-asset FK on spaces, and `plan_reference_panels` with source placement/calibration status. The complete [DDL](database/postgresql-schema.sql) and [Markdown DDL](database/postgresql-schema.md) include it. New databases use the complete DDL; existing databases already on 002 use 003. Seeds use `ON CONFLICT DO NOTHING` and do not silently replace old rows; existing database fixture upgrades require explicit review. Relational geometry retains the existing demo unit conversion; unverified drawing panels are explicitly marked uncalibrated and must not be consumed as surveyed coordinates/AR anchors.

## Verification

Run lint, TypeScript, unit tests and `node scripts/verify-editor.mjs --build`. Unit checks cover exact asset hashes, source offsets, unchanged Floor 1/Bus Gate, old-v2 compatibility, valid nonoverlapping geometry/global IDs, revenue reconciliation and Merge/Split metadata restoration. HTTP/UI checks cover reference loading and an existing blank draft's preview/backup/reload. SQL is prepared only; PostgreSQL execution and survey accuracy are not verified by these tests.

Frozen reference spaceStates also stores rentableAreaSqm separately from geometryAreaSqm; SQL occupancy totals use that business area when supplied, matching current report occupancy. The original v2 snapshots remain unchanged. Sample replacement freezes lazily loaded contracts before changing datasetId, so existing signing snapshots/amounts are retained even if the user has never explicitly saved the demo tenant directory.
