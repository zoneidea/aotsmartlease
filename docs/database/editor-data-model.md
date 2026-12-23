# Editor v2 data dictionary and migration

## Half-depth standard samples (22 December 2026)

The presentation depth now uses canvas.width/300 instead of /150, without changing percentage/DTO mapping: source extrusionHeight=22 and Facility elevationPct=100 remain 100%. All generated demo scopes now use that baseline; full-demo-workspace.json source snapshots and demo-seed.sql source_document/displayExtrusionPlanUnits entries were normalized to 22. Non-height seed content is unchanged. The SQL data fixture is synchronized with the JSON baseline; it was not executed. Existing schema DDL and Markdown DDL need no changes because no column, table or constraint changed. Browser drafts/publications and recorded contract/version snapshots are not automatically migrated.

## Uniform Viewer elevation mapping (22 December 2026)

No SQL column/table/constraint is added. Existing plan_drafts.document and floor_plan_revisions.source_document retain blocks[].geometry.extrusionHeight exactly: 22=100%, 33=150%, 66=300%, 0=flat. The Editor's percentage is derived, not a separate persisted field. Retain custom legacy heights and immutable historical source documents. When projecting map features, carry this display metadata in map_features.style.extrusionHeight; keep metre footprints in space_revision_geometry.geometry separate from presentation values. Facility style.elevationPct remains 0–300, default 100. Both use the same shared plan depth at 100% regardless of footprint dimensions.

Do not treat extrusionHeight or Facility percentages as surveyed metres, contractual area or physical/AR elevation. Height edits leave area, lease references, signing snapshots, revenue and occupancy formulas unchanged. Save/Publish uses the existing draft/revision/audit flow. Existing [executable SQL](postgresql-schema.sql) and [Markdown DDL](postgresql-schema.md) remain in sync without migration; no SQL is executed. [API examples](../api/editor-workflow.md).

## Application DTOs

| Field | Meaning / storage |
|---|---|
| `meta.locationId` | Stable catalog plan-scope ID; legacy building/floor names retained for compatibility |
| `meta.revision` | Nonnegative draft CAS token, increases on committed save |
| `meta.readSource` | Projection label: published, legacy-preview, unpublished; not authority supplied by a client |
| `schemaVersion` | Additive document v2 marker; v1 remains readable |
| `boundary.points` | Business containment in original plan coordinates, independent of reference visibility |
| `retiredSpaces[]` | Historical blocks that reserve internal IDs/codes |
| `blocks[].usage` | rentable (legacy default), common, closed |
| `blocks[].rentableAreaSqm` | Optional entered leasable area; defaults to measured geometry for rentable blocks |
| `blocks[].lifecycle` | Optional active/retired marker; Merge/Split state remains derived from retained events |
| `Tenant.spaceCodes[]` | Signing code set for a multi-space lease; primary `spaceCode` remains stable |
| `Tenant.signingSpaceIds[]` | Stable internal signing identities |
| `Tenant.signingGeometry[]` | Verified signing block snapshots when recorded; absent legacy snapshots must not be invented |
| `Tenant.openingStatus` | open / not-open sample opening state |
| Version snapshot | immutable document, reason, actor, UTC timestamp, effective date and operation key |

Geometry area is derived, not a mutable contractual amount. Stored business areas use sqm and THB rates remain unchanged by plan edits. Decimal rounding of contractual bills and revenue-sharing formulas is a separate business decision.

## PostgreSQL mapping

| Table / changes | Keys and responsibility |
|---|---|
| `plan_areas` | UUID PK, unique external_id, level FK, name/survey status/notes |
| `plan_scopes` | UUID PK, external ID, level FK, nullable area FK, legacy names; one main scope per level |
| `plan_drafts` | scope PK/FK, revision_no, base revision FK, JSONB document, schema_version, actor/time |
| `floor_plan_revisions` extension | scope FK, boundary JSONB, effective date; unique scope/revision_no |
| `plan_publications` | scope/revision FKs, effective date, publish timestamp, actor and reason; append-only |
| `spaces` extension | usage_kind, rentable_area_sqm; existing stable identity/lifecycle/code retained |
| `space_code_reservations` | normalized global code PK, stable space FK, reserved time; no code recycling |
| `space_revision_geometry` | revision+space PK/FKs, metre geometry, measured/rentable sqm, usage; append-only |
| `lease_space_assignments` | lease/space FKs, effective interval, signing code/footprint/area; signing fields immutable |
| `plan_command_receipts` | scope+operation key PK, request hash/response/time for atomic retries |
| `occupancy_snapshots` | scope+month PK, revision FK, unit and sqm counts, source |

Existing `space_change_events`, `space_change_members`, `leases`, `media_assets`, `audit_log` are reused. `leases.space_id` remains the backward-compatible primary reference; assignment rows extend it to multiple spaces. Never copy the full contract rent to every assignment. Legacy assignment backfill may have NULL signing footprint and records this uncertainty.

SQL triggers prevent changes/deletion of publication, geometry and reservation history; published revisions cannot be modified; signing assignment fields cannot be rewritten. FK existence and numeric checks are enforced. **The DDL does not enforce every same-scope or spatial rule**: Backend must validate scope/level agreement, nonoverlapping assignments where required, geometry validity, edge adjacency, same-floor participants and authorization. Additional SQL constraint triggers may follow after disposable-database testing.

## Coordinate conversion

Application payload coordinates remain original plan units (10/m) for compatibility. PostgreSQL `entry_geometry` and revision geometry are metre-based; convert x/y/width/height/radius/curve controls by 10 exactly once. Rotation remains degrees. Extrusion is display metadata, not altitude. `source_document`/draft JSON explicitly retains the DTO coordinate contract. Boundary conversion uses the same origin/unit. Never divide contractual sqm by 100 or reinterpret old px labels as metres.

## Migration execution plan

1. Preserve a database backup and export browser plans, tenants and settings separately. Retain immutable asset objects.
2. For a new disposable database, run [complete schema](postgresql-schema.sql), which includes migration 002. For an existing baseline, apply only [002](migrations/002_editor_revisions.sql).
3. The migration backfills legacy level scopes, reservations and primary lease assignments; it does not synthesize verified signing geometry.
4. Validate old/global code uniqueness, row counts, FKs, scope associations and coordinate units. Test triggers and rollback recovery on a disposable database.
5. Use [demo-seed.sql](demo-seed.sql) only in an isolated DEMO database. Inserts are deterministic and do not update existing data. Existing conflicting master rows must be reconciled explicitly rather than overwritten.
6. Backend save uses transaction + conditional revision update; write immutable events, geometry, receipts and audit in the same transaction. Publish appends a new effective publication; readers choose latest effective date then publish time. A migration job must not silently publish drafts.
7. Keep old columns during rollout. Revert the application using its backup if needed; do not drop new history tables as a rollback strategy. Restore database backup only through the controlled recovery process.

SQL was prepared, not executed: no PostgreSQL CLI/server was available during this implementation. Browser history is not equivalent to these database guarantees. No PostGIS extension or new runtime stack is introduced.

Additional metadata: `meta.datasetId` is retained in plan_drafts.document / floor_plan_revisions.source_document and selects the DEMO historical baseline; it does not need a duplicate relational column. occupancy_snapshots also stores billed/paid/sales aggregates, frozen space_states and contract_ids; these are source-labelled snapshots, not accounting ledgers. leases.opening_status matches optional openingStatus. Normalized contract-number uniqueness is enforced after duplicate preflight. All effective dates use Asia/Bangkok business dates; audit timestamps remain UTC.

Space lifecycle_status now includes retired as well as active/merged/superseded. Merge resultUsage maps to spaces.usage_kind and immutable revision geometry usage_kind; it does not require a duplicate table/column. Rentable area totals are preserved through merge/new partition and contractual area remains independent.

## Reference drawings (migration 003)

Optional block drawingCode/drawingAreaSqm/sourceDrawingId map to spaces.drawing_code/drawing_area_sqm/source_drawing_asset_id (media_assets FK). No global unique index is applied to a printed drawing code. media_assets.pixel_width/pixel_height store image dimensions, not metres. plan_reference_panels uses scope+panel key PK, asset FK, placement in display plan units, calibration status and notes. Floor 3 panel coordinates are not a surveyed join. Draft/signing/revision JSON retains this metadata. Read [reference mapping](../REFERENCE_PLANS.md) and apply [003](migrations/003_reference_drawings.sql) only after 002 on an existing baseline; the complete DDL already includes both. SQL not executed.

Frozen reference spaceStates also stores rentableAreaSqm separately from geometryAreaSqm; SQL occupancy totals use that business area when supplied, matching current report occupancy. The original v2 snapshots remain unchanged. Sample replacement freezes lazily loaded contracts before changing datasetId, so existing signing snapshots/amounts are retained even if the user has never explicitly saved the demo tenant directory.

## History UI reliability mapping (15 December 2026)

No tables, columns or persisted DTO fields are added by the Plan history repair. Existing plan_drafts, floor_plan_revisions, plan_publications, plan_command_receipts and audit_log remain the production mapping. Restore updates the draft and appends a revision together using the existing repository journal/rollback; the real backend must perform that operation in one database transaction. Validation is read-only. historyBusy is transient Zustand/UI state only and must not become a database column. Raw history backups preserve existing snapshots/operations JSON; strict shape/scope validation does not silently migrate or delete data. Contracts/signing geometry and publications are unchanged by a draft restore. No SQL migration or DB execution is needed for this UI/workflow repair.

The shared DEMO audit writer also uses the existing getRandomValues ID helper, so creating a version does not fail while preparing its audit entry when randomUUID is unavailable. Browser audit IDs remain opaque strings in the existing DTO; the production backend remains responsible for authoritative database IDs/actors. No audit field or SQL column is added.

## Dashboard projections

The /dashboard page and commercial/dashboard API reuse current publications, spaces, lease/signing/lineage data, opening_status and occupancy_snapshots. All added request/response fields are transient projections; no new persisted column/table or SQL migration is required. [Complete field mapping](dashboard-data-model.md).


## Workspace read-scope update (16 December 2026)

Removing the implicit default-floor HTTP read adds no tables, columns, migrations or persistent cache. Existing plan scopes, drafts, publications and lease/master records supply the all-floor snapshot; resource adapters continue to distinguish published report geometry from Tenant drafts. The local default seed uses existing locationId/datasetId metadata, matching its HTTP fixture. A real resource API reads these authorized records directly rather than fetching an arbitrary Floor 1 as a prerequisite. Existing database mappings and DDL remain unchanged.

## Facility silhouettes

Optional Facility.shape points/style/trace provenance reuse map_features.geometry, style and properties plus exact draft/revision source JSON. No SQL schema migration or financial formula change is needed. [Field mapping](facility-shapes-model.md).
