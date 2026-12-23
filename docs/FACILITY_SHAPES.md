# Facility shapes: local image tracing and templates

Updated 22 December 2026, Asia/Bangkok. Browser-local DEMO workflow; no external image service or backend deployment.

## Create from a plan image

1. In Editor > Facilities choose **Create from plan image**. A loaded background is required, including a rasterized uploaded PDF page.
2. Use zoom buttons and Pan to reach one object, then Select region and drag a tight rectangle with a clear margin. The rectangle selects source pixels; it is not the resulting footprint.
3. **Detect outline** thresholds dark lines, closes small gaps, follows closed outer contours and simplifies the silhouette locally. It does not call AI/OCR or upload pixels.
4. Review the overlay and Outline preview. Adjust threshold/gap closing/simplification and detect again if needed. Failed detection creates nothing: tighten the crop or use a template.
5. **Edit points** enables draggable handles and point-number/X/Y fields. Add/remove points, name the facility and choose muted fill/outline colors. Crossing/duplicate edges block confirmation. **Create Facility** commits the reviewed draft object.
6. Use existing move/resize/rotate, outline editing, duplicate/delete, undo/redo and Save controls. **Publish demo** opens Versions & publish: enter a change reason/effective date and choose **Publish revision** to expose the immutable revision to Viewer. Later draft edits require another publication.

Trace placement maps natural image pixels through calibrated background dimensions, keep-aspect placement, offsets and rotation. It does not alter the background/grid. Confirmation is rejected if the location/canvas/background or edited facility changed meanwhile. Cancel/Escape leave the draft unchanged; modal keys do not trigger Editor shortcuts.

## Templates and Viewer

**Facility shape templates** works without an image: Long oval, T, L, U and Rounded. Templates start centered in the plan; existing Properties resize/rotate them. Original icon tools and Draw restroom boundary remain available.

Viewer renders silhouettes with a thin outline and optional name. Facilities now use a raised roof by default; see the elevation controls below. Icons are hidden on new silhouettes for clarity, and Show facility icon can enable a framed symbol. Facility UUIDs remain separate from Space IDs, tenants and leases: no rentable area, occupancy, unit count or revenue changes. Existing Save/Publish audit/version workflows cover these edits. Old facilities without shape remain compatible.

## Framed symbols and elevation

Facility symbols in Viewer have rounded colored frames and padded white pictograms, matching the Editor. Default frames use the shared cyan; semantic symbol colors such as emergency-exit green remain. The unisex restroom symbol shows two people and a separator. Whole symbols fit inside the frame rather than being cropped to the outline.

In Facility properties, **Viewer elevation** has a number field/slider from 0–300%, **Match shop height** (100%) and **Flat** (0%). New facilities store 100%; missing legacy values also render at 100% without modifying the saved record. At 100%, every Facility and default shop uses one shared plan depth (`canvas.width / 300`), independent of footprint size. Current 100% equals the preceding 50% depth; the control default remains 100. Explicit percentages scale that result linearly. Shops offer the same controls using geometry.extrusionHeight (22 = 100%). This is a display effect, not surveyed physical height; bases, dimensions and boundary/shape points stay fixed. The latest height/stacking changes have separate backups and verification in the [Viewer guide](VIEWER_BLOCK_PRESENTATION.md).

Icons, restroom boundaries and traced/template silhouettes support elevation. Editor retains a 2D footprint for accurate positioning; the raised presentation is in Viewer. Save the draft and publish an effective revision to update Viewer. Existing publications stay immutable.

This follow-up is backed up separately in `artifacts/facility-badges-elevation-1797876262993/`, with its own guarded restore.ps1. Reverting this follow-up preserves the image tracing/template tool from the preceding change. Lint, typecheck, 123/123 unit tests (17 files), isolated Next.js production build and the final full Edge regression (83/83) passed. Framed white glyphs, rounded frames, default/legacy elevation, adjustable/flat roofs, fixed bases, custom shapes, API round trips and draft/publication isolation were verified. The Viewer screenshot was visually reviewed. Backup hashes verified 15/15; all 318 relative documentation links resolved. No dependencies or SQL migrations were added.

Viewer names are capped at 11 screen pixels during zoom. Floors containing only facilities use a small corner status and a Facilities only inspector message instead of an empty-floor message across the drawing.

## Limits

- This is assisted outer-silhouette tracing, not a surveyed CAD importer. Internal belt lines/holes/details remain in the background. Equipment identity and dimensions are not inferred from text.
- Broken/low-contrast lines, dark grids joined to the object, labels crossing edges or clipped crop boundaries can prevent usable detection. Review is mandatory; templates are explicit fallbacks, not fabricated trace results.
- Crop processing uses at most 384px on its longest side (algorithm ceiling 512px) and 256 normalized output points. External image origins must allow canvas access; same-origin/local uploaded images need no external service.
- Crops/previews are temporary. Provenance stores only source name, the detected silhouette's source-image bounding rectangle and settings, not raw pixels or survey verification.

[Mock contract](api/facility-shapes.md) · [DB mapping](database/facility-shapes-model.md)

## Original tracing/template backup

For the latest framed-symbol/elevation follow-up, use the separate backup above. The following backup is for the original image tracing/template release. Starting files, including the preceding shallow-block/pin UI and uncommitted API fixes, are backed up at `artifacts/facility-trace-1797872471505/`. The guarded helper verifies original/post-change hashes and workspace paths before restoring originals and archiving newly added files. It stops if newer edits exist; no Git reset or deletion is used. To undo only this Facility tool change, run from the repository root:

```powershell
& '.\artifacts\facility-trace-1797872471505\restore.ps1'
```

Latest verification: Lint, typecheck, 123/123 unit tests (17 files), isolated Next.js production build and the final full Edge regression (83/83) passed. Framed white glyphs, rounded frames, default/legacy elevation, adjustable/flat roofs, fixed bases, custom shapes, API round trips and draft/publication isolation were verified. The Viewer screenshot was visually reviewed. Backup hashes verified 15/15; all 318 relative documentation links resolved. No dependencies or SQL migrations were added.

Screenshots: trace-desktop.png, viewer-desktop.png and templates-mobile.png in the backup directory. Use restore.ps1 -CheckOnly to validate rollback preconditions without changing files; a real restore first retains the edited originals in state-before-rollback-* and archives new files in rolled-back-new-files. Stop the dev server before an actual rollback.

Latest follow-up rollback (preserves the image tracing/template tool):

```powershell
& '.\artifacts\facility-badges-elevation-1797876262993\restore.ps1'
```

Initial full regression had one five-second Viewer detail-loading timeout while the page still showed Loading space details. The subsequent full run passed 83/83. No application exception was observed in that failure snapshot; the exact timing cause was not isolated.
