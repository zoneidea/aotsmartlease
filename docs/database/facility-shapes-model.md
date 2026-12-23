# Facility shape fields and PostgreSQL mapping

Existing `map_features` JSONB geometry/properties/style and revision source JSON support this change. No new table/column/enum migration is needed; [executable SQL](postgresql-schema.sql) and [Markdown DDL](postgresql-schema.md) remain unchanged. SQL was not executed.

| App/API data | Proposed production location |
| --- | --- |
| Facility.id | map_features.source_id; server-owned id remains the DB UUID |
| Facility.floorId | Authenticated level/revision resolution; floor_plan_revisions.level_id / map_features.revision_id |
| type / iconType | properties.facilityType / iconType, including custom; feature_type remains facility and space_id is NULL |
| x/y/width/height/rotation | geometry, in world-plan coordinates |
| shape.points | geometry.points with geometry.coordinateSpace=`local-unit`, normalized relative to width/height |
| fillColor / borderColor / opacity | style |
| Facility.elevationPct? | map_features.style.elevationPct; display-only 0–300%, missing = 100. Full DTO remains in draft/revision source JSON. No physical-height or rental-area column is added. |
| source / showIcon / trace | properties.shapeSource / showIcon / trace; provenance is not survey verification |
| name / details / labelVisible | map_features.name / properties.details / style.labelVisible |
| Exact DTO and legacy boundary | plan_drafts.document / floor_plan_revisions.source_document |

Validate 3–256 simple normalized points, finite geometry, bounded style/provenance and matching type/icon. Production should transactionally write revision features and audit records, preserve immutable publications and resolve source media through permitted assets rather than filenames. Facilities never enter spaces/lease assignments or financial aggregates; no Space ID is reserved. Current reports, Dashboard, Tenants and import datasets need no new formulas.

[Workflow](../FACILITY_SHAPES.md) · [Mock DTO](../api/facility-shapes.md)
