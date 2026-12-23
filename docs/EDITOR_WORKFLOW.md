# Floor Plan Editor: measured drafts and immutable publications

Updated 15 December 2026, Asia/Bangkok. This remains a **DEMO DATA**, browser-persistent workspace. It does not deploy a database or authenticated production API.

## Editing and dimensions

The existing Next.js/React/TypeScript/Konva stack and solid `#03a9f4` chrome are preserved. The isometric toggle remains hidden. Blank plans and seed geometry work without image uploads.

Save commands in the header and shop/facility Properties use the shared cyan primary style. Delete commands in Drawing tools and Properties use red text, including hover/focus states; lock/history guards and deletion behavior are unchanged.

Header Publish demo uses the reference turquoise accent `#2dd4d4` with dark `#073b4c` text/icons, a teal border and a slightly deeper hover shade. Its 36px command size and publish workflow are unchanged. Save retains the main cyan `#03a9f4`.

Properties Save/Duplicate/Delete share the same 36px height and 16px icons. Text-bearing header commands also use 36px; generic icon-only commands retain 28px. The shared primary/secondary height no longer differs by button color.

The eight Drawing tools actions (Undo/Redo/Snap/Grid/Rotate/Resize/Duplicate/Delete) use four columns and two rows, with 60px tiles, an 18px icon above a 10px label and a 4px gap. Narrow sidebars allow labels to wrap inside the tile rather than clipping content. Active tiles retain cyan #03a9f4, Delete retains red text, and disabled states retain their existing colors. These stacked tiles are separate from generic 28px icon-only controls; keyboard shortcuts and actions are unchanged.

Position and bounding width/height are editable in metres. Internal coordinates remain **10 plan units per metre**, upper-left origin and downward Y. Existing pixel-labelled files retain their numeric coordinates; no existing coordinate is reinterpreted as one metre. Rotation is degrees. Geometry area is separate from optional `rentableAreaSqm` and immutable lease `areaSqm`. Rounded rectangles use the analytic rounded-corner area. Curves use the existing adaptive polyline flattening (0.2 plan-unit flatness criterion, depth cap 9); resulting areas are estimates, not certified survey measurements. Polygon bounding width/height are not individual edge lengths. Width/height edits scale local points and curve controls together.

Grid starts enabled at scale 1:100. Grid cell metres equal scale/100; zoom changes screen projection only. Display/grid scale is not certified paper print scale. The Measure tool measures two clicked world points in metres. Two-touch gestures provide editor pinch/pan; physical device validation remains required.

## Reference and business boundary

Reference images and business containment are independent. Hiding/replacing/resizing an image leaves Space geometry, lease area and business boundary unchanged. A drawn plan outline can become the business boundary; setting a boundary checks existing spaces first. `Set boundary from reference` explicitly adopts reference bounds. Removing containment requires confirmation. An unset boundary permits work and displays a notice. A dashed line identifies the boundary. Polygon clipping checks actual footprints rather than bounding rectangles; overlaps and new outside-boundary shapes are rejected. Existing invalid imported/legacy shapes remain available for correction, but publishing requires a valid plan.

## Identity, locking and leases

Codes are reserved across available locations, current blocks, retired blocks and Merge/Split snapshots. Whitespace/case normalization remains. Retired codes are not reassigned to unrelated spaces. Ordinary deletion archives an uncontracted space. Signed spaces cannot be silently renamed or removed; use the explicit Merge/Split lineage or an effective lease amendment. Lock blocks Properties, transforms and deletion; Unlock itself is permitted. Lock is not authorization.

New Viewer-issued contracts record signing IDs/geometry. Older records without verified signing snapshots remain explicitly labelled legacy/unverified. Changing geometry never rewrites the contractual area/rate. The runtime retains a denormalized lease DTO for compatibility, extended with multi-space signing references; PostgreSQL normalizes assignments. No new rent, tax or sharing formula is invented.

## Save, versions and publish

- Save (header or Properties) and Autosave persist the latest draft and increments its revision token. Conflicting tabs receive a reload/export message. Workspace events refresh consumers without requiring navigation.
- In **Plan history & validation**, enter a reason and effective date, then Create version or Publish revision. Autosaves do not create version snapshots.
- Version history compares added/removed/changed IDs. Preview Restore, review the replacement, then Back up & apply; a portable JSON backup is downloaded. The restored draft and new snapshot are committed in one repository write while retaining lineage and retired IDs. Failed commands leave the current visible/saved draft and prior history intact; restoring does not publish automatically.
- Published snapshots are immutable. After publishing, later draft edits do not change Viewer/current report geometry until another publication becomes effective.
- A legacy location without a publication still opens from the draft fallback (`meta.readSource: legacy-preview`). Viewer and its Full Space Detail omit the legacy-preview banner while retaining DEMO DATA. It is not promoted to a published revision. Future-dated publications do not become visible early; their unavailable warning remains.
- Import JSON shows location/count/diff, validates it, downloads the current backup and retains history checks before applying. Reset is blocked for versioned or Merge/Split-tracked floors.

**Limits:** browser storage can be cleared or edited by the browser owner. Published history and audit are immutable through application workflows, not a security boundary. Image-heavy version history can exceed localStorage quota; the failure must be shown and existing saved data retained. Browser multi-key writes use rollback on ordinary failures; browser-process termination between writes is not a server transaction. `navigator.locks` serializes supported browser writers; an older browser without Web Locks cannot guarantee simultaneous-write serialization. Production requires the documented transactional backend.

## Merge / Split

The existing arbitrary edge-connected footprint union, split presets and exact original-ID restoration remain. Preview displays resulting geometry and area totals, related contracts and explicit result zone/status for Merge. Existing no-holes geometry representation is retained; unsupported hole-bearing results are rejected instead of filled. Signing codes are unchanged. Multi-space contract descendants are deduplicated.

## Recovery and checks

Source backup: `artifacts/editor-upgrade-2026-12-14T12-13-20-877Z/`. This is separate from the earlier rollback recovery. Keep it before replacing dependencies/artifacts. Runtime replacement downloads a plan backup; plan JSON is not a complete tenant/admin backup.

See [cross-page impact and acceptance](EDITOR_ACCEPTANCE.md), [demo coverage](DEMO_DATASET.md), [API](api/editor-workflow.md) and [database migration](database/editor-data-model.md).

Navigation between Editor and Viewer now retains the selected Building/Floor. Existing legacy coordinates continue to display correctly in metres. Save status distinguishes pending, saving, saved and failed. Business dates use Asia/Bangkok.

## Supplied drawing references (current)

See [reference plan mapping](REFERENCE_PLANS.md) for the 187-space fixture, default Floor 2 reference, original Floor 1/Bus Gate preservation, uncalibrated display coordinates and safe updates to existing drafts. Optional blocks[].drawingCode, drawingAreaSqm and sourceDrawingId are validated, exported and retained in signing/history snapshots. New Merge/Split results and duplicates clear copied drawing identity; exact restoration restores it.

## Plan history and validation controls

- The duplicate sidebar **Save draft** button has been removed: it called the same save operation as the header/Properties Save buttons. Save and Autosave keep the latest draft, not an immutable history entry.
- Open **Versions & publish**, enter a change reason and effective date, then **Create version** or **Publish revision**. Missing input is explained next to the controls. History shows numbered snapshots, actor, reason, saved time in Asia/Bangkok and effective date; Compare with draft lists added/removed/changed IDs.
- **Validate plan** calls the existing mock command API without saving or incrementing the draft revision. It checks geometry/containment and local identity reservations. A timestamped result lists issues and lets the user select the affected block. Changing the draft marks results stale until revalidated. An unset business boundary is disclosed separately.
- Failures appear inline as well as in the existing toast. Publication validates first. Controls that can change the plan or location are temporarily inactive while a history write is pending; operation IDs use the existing getRandomValues-based ID helper, which also works when randomUUID is unavailable on HTTP LAN origins.
- Restore previews are location-specific and are cleared when changing Building/Floor. On apply, the chosen snapshot is reconciled against the latest saved draft, not a stale preview. Lock, contracts, lineage, identity and revision-conflict checks remain in force. Restore of a changed locked space requires unlocking that space first.
- Saved history is validated before use, including snapshot document shape and location. Invalid/unsupported history is preserved and shown as unavailable rather than crashing the Editor or clearing records. **Export history JSON** downloads the exact stored history for recovery, including malformed JSON. It is a history backup, not a plan-only Import JSON document. Browser recovery must be reviewed manually; no automatic reset is performed.
- History changes in the same browser/cross-tab refresh the panel. See [API mapping](api/editor-workflow.md) and [database mapping](database/editor-data-model.md). No runtime backend or database connection has been added.
