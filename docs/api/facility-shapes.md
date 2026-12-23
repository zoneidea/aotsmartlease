# Facility shape DTO and existing mock commands

Selected pixels stay in the browser; there is no image-processing HTTP endpoint. Existing `POST /api/mock/plans/commands` accepts optional `shape` on `plan.facilities[]`. Save/validate/version/publish/detail/restore/published snapshots share the document schema; JSON import/export and local history retain it. Old facilities remain valid.

| Field | Validation / meaning |
| --- | --- |
| Facility.type / iconType | Adds `custom` / `custom`; old amenity types remain supported |
| Facility.elevationPct? | Finite 0–300, display-only percentage relative to the default shop roof; omitted means 100%, zero means flat. New facilities use 100. Persisted by existing save/publish/restore commands, independent of shape. |
| shape.points | 3–256 simple finite `{x,y}` polygon points, both 0–1 relative to facility width/height; no crossings/duplicate edges/zero area |
| shape.fillColor / borderColor | Six-digit hex colors |
| shape.opacity | 0.1–1 |
| shape.source / showIcon | `trace` or `preset` origin; boolean icon display |
| shape.trace? | Source name max 300, detected silhouette source-image bounds (not the whole selection crop), x/y >=0 and positive width/height, threshold 20–240, integer gapClosing 0–2, simplification 0.5–8 |
| Facility x/y/width/height/rotation | Existing finite world-plan geometry, mapped from calibrated background coordinates |

Malformed outlines return existing HTTP 400 `INVALID_REQUEST`. Valid changes retain revision/idempotency/lineage checks. Creating a shape is a draft edit, not automatic publication. Shape rendering supersedes legacy restroom boundary rendering only when shape exists.

[Example JSON](../../data/seed/facility-shapes-example.json) supplies a `facilities` array to copy into an otherwise valid document. It is illustrative, not injected into saved data. The renderer consumes numeric points/colors, never submitted HTML or arbitrary SVG/path strings. Production must authenticate floor scope and load trusted revision state.

[Workflow](../FACILITY_SHAPES.md) · [DB mapping](../database/facility-shapes-model.md)
