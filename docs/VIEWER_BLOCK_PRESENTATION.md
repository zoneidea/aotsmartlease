# Floor Plan Viewer: shallow blocks and selected-space pin

Updated 23 December 2026, Asia/Bangkok.

## Plain Viewer plan surface (23 December 2026)

The Viewer uses a plain light surface behind the floor-plan image or hand-drawn outline. It does not draw an application grid, regardless of the Editor grid setting. Uploaded/reference image content and opacity, plan borders, raised spaces/Facilities, selection and camera gestures retain their existing behavior. Grid, snap and scale remain Editor tools; no plan/API/mock/database fields change. Originals are backed up under `artifacts/viewer-no-grid-20261223/`.

## Current behavior

- Shared brand bars omit the Terminal/location pill and view badge; DEMO DATA and workspace-level location selectors remain. Viewer **Hide filters / Show filters** releases the desktop sidebar width to the plan without clearing active filters or remounting the map. Hidden controls leave the keyboard/accessibility tree. Mobile widths (<=760px) keep Filters/Map/Details panels; a previous desktop collapse never prevents opening mobile Filters. The collapse state is temporary UI state, not a stored plan field.
- Viewer and its Full Space Detail omit the legacy draft preview banner. The existing unversioned fallback and `meta.readSource` are unchanged. No effective publication still shows its unavailable warning; publishing, saved records and report projections are unchanged.
- Default shop roofs and Facilities have the same shallow height within each plan, independent of footprint size. Shared depth is `canvas.width / 300` (legacy canvas when absent): current 100% has exactly the previous 50% depth. Shops still scale it by `geometry.extrusionHeight / 22`; Facilities by `(elevationPct ?? 100) / 100`. Zero is flat. The fixed base stays at its original coordinates; zoom scales the whole scene naturally.
- Roofs keep the exact, opaque Zone master fill. Unselected roofs at rest have no colored perimeter: a thin 0.8px white seam separates adjacent roofs, and the fixed base has no outline. Side walls retain their existing depth shading and structural seams. Unmatched legacy zones use their saved colors.
- Unselected mouse hover/visible keyboard focus shows a 2px outline using the exact Zone border color; it disappears on exit. The selected roof instead has a persistent 2.4px cyan (#03a9f4) outline plus the existing cyan/white pin, including initial selection. Selected cyan takes precedence over hover/focus and remains after pointer/focus exit until another space is selected. Hover is limited to hover-capable devices. Outlines do not intercept gestures. Clicking, keyboard activation, search or Find a space updates the same inspector selection.
- The pin is drawn after the blocks so adjacent roofs cannot hide it. It remains upright on rotated spaces and stays the same screen size during zoom. Its tip follows a real top edge or the highest boundary point on an irregular roof. It does not intercept clicks or touch gestures, and is hidden when filters have no matching space.
- Rental spaces paint as height planes: walls up to a plane first, then roofs on that plane. This lets the left stem of an L cover the right room's side wall while the lower room's roof simultaneously covers the L's upper-bar front wall. No whole-room ordering can represent both overlaps. Custom heights split only intersecting projected volumes at neighboring roof heights; unrelated heights do not fragment distant walls. Stable fixed-base ordering breaks ties; saved Editor layers and footprints remain intact.
- Zone master colors, expiry dots, Space IDs, floor navigation, pan/pinch/zoom and DEMO DATA labeling remain in place. Seed plans still work without uploaded backgrounds.
- Labels use an interior anchor and fitted text box from the actual footprint, rather than the bounding-box center. Concave L/U shapes can place text in a wider interior region and avoid the existing expiry badge. Candidate scan rows are bounded and placement is memoized per geometry/code/badge change. A roof clip is a final safeguard against text bleeding into a notch or neighbor. Shape geometry, area, position, height and alert meaning stay unchanged.

## Data/API/database impact

### Shared header and collapsible filters (23 December 2026)

This change only affects presentation and component state. No endpoint, mock JSON, storage keys or database columns change. Nine original files were backed up before editing under `artifacts/viewer-header-filters-20261223/`; the added `tests/viewer-layout.spec.ts` is included in the guarded rollback manifest. Run `restore.ps1 -CheckOnly` there to verify the snapshot before considering a rollback; the helper stops when newer edits exist.

Lint, typecheck, 140/140 unit tests (20 files), isolated production build and 30/30 related Edge browser tests passed. The six new layout cases cover eight shared-header routes, 1440/1000/780px map expansion with retained active filters/local data, keyboard activation, mobile access after desktop collapse and future-only publication warnings. The full rerun passed after correcting mobile toggle CSS precedence against shared command styles. Existing gestures, publication/history, contracts, reports, Admin and Merge/Split checks passed. Reviewed `collapsed.png`; all 326 relative documentation links resolve.

### Concave wall/roof stacking (23 December 2026)

Floor 2 LAD-201-01 wraps around LAD-201-02/03. Its bounding-box-based whole-block drawing put the L's front wall over both lower roofs. The Viewer now renders ground shadows, then wall bands and roof planes. At equal height every roof paints above every wall, giving left-over-right and lower-over-upper occlusion at both sides of a notch. Higher neighboring spaces split walls at intersecting roof planes so their above-plane walls/roofs still cover shorter surfaces correctly. Height cuts are transient and limited to intersecting projected volumes; the 187-distant-height regression stays at one band per room.

Roof controls remain the sole accessible buttons. Visible wall/base surfaces route pointer hover/click to the same space; drag-click suppression and map gestures remain. Zone hover, selected cyan borders, pins, fitted labels and expiry dots stay on roofs. Facilities retain their existing underlay behavior. No API/mock/database fields, physical geometry, contracts or stored layer order changes are needed.

Nine originals were backed up under `artifacts/viewer-surface-stacking-20261223/`; two new layer-helper/test files are tracked for rollback:

```powershell
& '.\artifacts\viewer-surface-stacking-20261223\restore.ps1' -CheckOnly
& '.\artifacts\viewer-surface-stacking-20261223\restore.ps1'
```

The helper verifies hashes and stops on newer edits. Lint/typecheck, 140/140 unit tests (20 files) and isolated production build passed. All 17 distinct related Edge scenarios passed: the initial run passed 16; the 150% probe after zoom was outside the viewport, so the test now pans the contact region into view and both 100%/150% cases passed again. Actual SVG hit ownership proves both lower roofs cover the upper-bar wall while the L stem covers the right wall, before/after zoom; wall hover/click and selected cyan state also pass. Labels, local plan storage, reference plans, gestures, Facilities and publication/history remain verified. Screenshots `floor-2-stacking-100.png` and `floor-2-stacking-150.png` were visually reviewed. All 326 documentation links resolve; backup/rollback hashes were checked without restoring files.

### Concave-room label placement (23 December 2026)

Floor 2 LAD-201-01 is L-shaped; its old bounding-box midpoint falls in the notch. The new presentation helper fits a padded label rectangle completely inside the sampled footprint, rejects boundary edges crossing the text box, and reserves the expiry-dot area. Labels follow rotation/zoom and label visibility; titles, inspector selection and full IDs remain available. No label anchors or clip IDs are persisted and no API/mock/DB fields are added. Drafts, publications, signing geometry and business totals remain untouched.

Six current originals were backed up before editing under `artifacts/viewer-concave-labels-20261223/`; two added helper/test files are recorded for guarded rollback:

```powershell
& '.\artifacts\viewer-concave-labels-20261223\restore.ps1' -CheckOnly
& '.\artifacts\viewer-concave-labels-20261223\restore.ps1'
```

The helper checks hashes and stops if later edits exist. Lint/typecheck, 134/134 unit tests across 19 files, isolated production build and 16/16 related Edge browser tests passed. The real Floor 2 LAD-201-01 through LAD-201-07 glyph bounds were checked against their SVG roof fills and expiry-dot bounds, with click selection and unchanged local plan storage verified. Other reference scopes, curved/rounded/U/rotated unit cases, colors, stacking, gestures, Facilities and publication/history regressions passed. The screenshot `floor-2-labels.png` was visually reviewed. All 326 documentation links resolve; original hashes and guarded rollback were checked without restoring files.

### Selected cyan border follow-up (22 December 2026)

Restored the persistent selected-space cyan outline while retaining borderless resting unselected roofs and Zone-colored hover/focus. CSS reuses the existing selected state and non-interactive roof outline; no API/mock/DTO/storage/database fields changed. Five current originals were backed up before editing at `artifacts/viewer-selected-cyan-20261222/`.

```powershell
& '.\artifacts\viewer-selected-cyan-20261222\restore.ps1' -CheckOnly
& '.\artifacts\viewer-selected-cyan-20261222\restore.ps1'
```

The guarded helper checks hashes and refuses to overwrite newer edits. Lint/typecheck, 129/129 unit tests (18 files), isolated production build and 14/14 related Edge browser tests passed. Coverage includes selected cyan precedence/persistence, pointer and keyboard selection transfer, resting/hover Zone colors, Admin changes, pan/zoom/touch, stacking and publication/history. The selected adjacent-block screenshot was visually reviewed; all 326 relative documentation links resolve. Screenshots are retained with the backup; original hashes and the guarded restore were checked without restoring files.

### Original hover-only border follow-up (22 December 2026)

This border change is presentation only: existing Zone master fill/edge supplies the colors. No API/mock data, DTO, storage, database or SQL change is needed. Half-depth 100% defaults, left-over-right/lower-over-upper order, Facilities, selection pins and effective publications remain. Six current originals were backed up before editing under `artifacts/viewer-hover-borders-20261222/`.

```powershell
& '.\artifacts\viewer-hover-borders-20261222\restore.ps1' -CheckOnly
& '.\artifacts\viewer-hover-borders-20261222\restore.ps1'
```

The helper verifies backup/current hashes and stops on newer edits. Screenshots `adjacent-default.png`, `default.png` and `hover.png` accompany the backup; the adjacent/default and hovered views were visually reviewed. Lint/typecheck, 129/129 unit tests (18 files), isolated production build and 15/15 related Edge browser tests passed. Coverage includes exact Zone/legacy colors, hover entry/exit, keyboard focus, selected-without-border state, Admin color updates, pin/zoom/touch, stacking, Facilities and publication/history regressions. All 326 relative documentation links resolve; original backup hashes and guarded rollback were checked without restoring files.

Viewer rendering does not mutate plan data. Editor **Viewer elevation** provides a number field/slider (0–300%), **Default height** (100%) and **Flat** (0%). Seed/new shops retain geometry.extrusionHeight=22 (100%); 150% saves 33 and 300% saves 66. Legacy custom values, including values above the new control range, remain intact until edited/reset. The numeric field displays legacy percentages; the slider thumb caps at 300%. Space locks, undo/redo, autosave and Save apply. Save updates the draft; effective Publish updates versioned Viewer geometry. Historical snapshots and prior publications remain immutable.

No endpoint, DTO field, database column or SQL migration is added. Existing validation, plan commands, JSON exchange, duplicates and Merge/Split snapshots retain the same height field. Elevation is presentation metadata, not metres or surveyed physical/AR height. Footprints, areas, contracts, occupancy/revenue and Space IDs are unchanged by height edits. See [JSON fields](JSON_SCHEMA.md), [API contract/examples](api/editor-workflow.md) and [DB mapping](database/editor-data-model.md).

## Half-depth 100% defaults and sample reset (22 December 2026)

The default label/control remains 100%, with the visual depth halved for shops, Facilities and selection pins together. All eight generated sample scopes (187 active blocks) now start at geometry.extrusionHeight=22, including traced reference rooms of different sizes. Removed their previous footprint-based height override. Facilities retain their existing 100% default. The export fixture and SQL seed contain only standard heights (229 source block snapshots and 416 JSON/SQL display height entries respectively). Only height metadata changed; all other fixture content is unchanged.

This sets the current generated examples and importable seed baseline. Existing browser-saved custom drafts/publications and immutable contract/version history are retained; use the existing reviewed sample replacement flow if replacing a saved sample. No automatic browser reset or SQL execution runs.

Fourteen current originals were backed up under `artifacts/viewer-half-default-20261222/`. To undo this latest change only, run from the project root:

```powershell
& '.\artifacts\viewer-half-default-20261222\restore.ps1' -CheckOnly
& '.\artifacts\viewer-half-default-20261222\restore.ps1'
```

The helper checks hashes and refuses newer edits. Lint/typecheck, 129/129 unit tests (18 files), isolated production build and 17/17 related Edge browser tests passed, including all eight mock API samples (187 blocks), half-depth defaults, custom height/flat/reset, immutable publications and stacking. The screenshot `half-depth-default.png` was visually reviewed. All 326 documentation links resolve; fixture content outside elevation metadata is unchanged. Verification is recorded in the current change log.

## Original uniform height / stacking backup (22 December 2026)

The latest change has a separate backup at `artifacts/viewer-uniform-elevation-20261222/`: 16 current originals before editing and post-change hashes for three added source/test files. Earlier Zone colors and Facilities are preserved. From the repository root:

```powershell
& '.\artifacts\viewer-uniform-elevation-20261222\restore.ps1' -CheckOnly
& '.\artifacts\viewer-uniform-elevation-20261222\restore.ps1'
```

The helper stops on newer edits, snapshots current files before restoring and archives added files without deleting them. Verification is recorded in the current change log. The regression screenshot is `left-over-tall-right.png` inside this backup.

Verification: lint/typecheck, 128/128 unit tests across 18 files, and isolated production build passed. The 34 existing related Edge scenarios passed, and the new elevation workflow passed after correcting its test locators, required request date and native confirmation handling (35 distinct passing scenarios). Coverage includes uniform roofs across sizes/Facilities, short-left/tall-right and lower/upper hit testing, zoom, lock, undo/redo, API height round trip, flat/reset, immutable publications, reference plans and Merge/Split history. The desktop screenshot was visually reviewed; the existing phone gesture regression passed. All 326 relative documentation links resolve. Build output is .next-editor-verify; no dependencies or permanent build settings changed.

## Zone color follow-up backup (22 December 2026)

Six current originals were backed up before the color change under `artifacts/viewer-zone-colors-20261222/`, including previous Facility work. To roll back only this follow-up, run:

```powershell
& '.\artifacts\viewer-zone-colors-20261222\restore.ps1' -CheckOnly
& '.\artifacts\viewer-zone-colors-20261222\restore.ps1'
```

The helper verifies backup and post-change hashes before restoring, and refuses to overwrite newer edits. Admin Zone edits flow through the existing master settings and update Viewer colors without editing saved plan geometry or adding API/mock/database fields.

Lint, typecheck, 123/123 unit tests (17 files), isolated production build and 16/16 related Edge browser tests passed. The browser regression covers all default Zone colors, saved-color fallback, hover/focus/selection, Admin color updates and unchanged local plan data, plus map gestures/stacking, Facilities and Merge/Split history. All 318 relative documentation links resolved. The visually reviewed screenshot is saved alongside this backup as `exact-zone-colors.png`. Early runs failed from host memory exhaustion; the build passed after memory became available using temporary `RAYON_NUM_THREADS=1`, `UV_THREADPOOL_SIZE=1` and `NODE_OPTIONS='--max-old-space-size=1536 --v8-pool-size=1'`, without permanent configuration changes.

The relevant browser/build check can be repeated from the repository root:

```powershell
node scripts/verify-editor.mjs --build tests/floor-plan.spec.ts tests/admin.spec.ts tests/facilities.spec.ts tests/facility-elevation.spec.ts --timeout=60000
```

## Original shallow-block backup and rollback (21 December 2026)

Before edits, eight originals were copied with SHA-256 hashes into `artifacts/viewer-low-blocks-1797870262632/`. The backup includes the three runtime files, associated tests, feature inventory, documentation index and current changelog; it preserves the earlier uncommitted API recovery work.

To restore this change, from the repository root run:

```powershell
& '.\artifacts\viewer-low-blocks-1797870262632\restore.ps1'
```

The helper verifies backup hashes, workspace paths and current files against the recorded post-change hashes before copying. It stops if newer edits exist, rather than overwriting later work. It performs no Git operations or deletion. The newly added presentation guide can remain as an archive after rollback. Restart the dev server if necessary and rerun the required checks after restoring.

## Original shallow-block verification (21 December 2026)

Lint, typecheck and isolated Next.js production build passed. Unit tests: 113/113 across 15 files. Relevant Edge Viewer/reference-plan browser regression: 12/12, covering all reference scopes, overlapping roofs, selection, desktop/mobile navigation, touch gestures and Merge/Split history. Desktop and mobile screenshots were visually reviewed; the selected pin measures about 25.5 x 33.5 CSS px on both, and the 390px mobile viewport has no horizontal overflow. Backup hashes verified 8/8 and rollback helper PowerShell syntax validated without restoring files. All 300 relative documentation links resolved. Tests cover shallow depth without saved-geometry mutation; selected pin updates, constant screen size, rotated spaces, keyboard access, no-result filtering and unchanged local plan storage, alongside the existing Viewer stacking/navigation/gesture checks.

Screenshots before/after, mobile screenshot and visual measurements are stored with the backup as before-map.png, before-closeup.png, after-map.png, after-closeup.png, after-mobile.png and visual-metrics.json. The build uses .next-editor-verify to avoid replacing the active development .next directory.
