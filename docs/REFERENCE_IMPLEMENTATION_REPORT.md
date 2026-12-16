# Reference plan implementation report

Completed against the supplied drawings, 15 December 2026 (Asia/Bangkok). [Behavior, assets, relationships and migration](REFERENCE_PLANS.md). No package install, backend connection, PostgreSQL execution, deployment or remote push.

## Changes

- Seven original PNGs copied unchanged; one self-contained two-panel SVG built from the original PNG bytes. 187 spaces / 45 mock contracts across eight scopes.
- Six reference scopes use traced rectangles/polygons; Floor 1 and Bus Gate preserved. Extra spaces are vacant demo inventory. Actual dimensions, zoning and tenancy are unverified.
- Drawing labels/source/area remain separate from stable Space IDs and contractual snapshots. Existing drafts/publications win; sample replacement requires preview and backup.
- Per-space simulated billed revenue reconciles with floor snapshots. Existing old-v2 signing records/history are preserved; pending contracts do not earn mock historical billing. SQL seed uses the same business area as reports.
- Exports embed bundled images; fresh Floor 2 uses its reference, explicit blank variants and saved blank drafts remain usable. New Merge/Split/duplicate identities clear original drawing labels/areas; exact restoration retains originals.

## Verification

Lint, TypeScript and 53 unit tests passed. Isolated production build passed. All 48 Edge integration/E2E tests passed, including upgrade of unsaved old-v2 signing records and portable exports. Final results are in [the change log](CHANGELOG.md); screenshots for all six reference scopes are in artifacts/reference-review. PostgreSQL migrations were prepared and inspected, not executed. MD/SQL DDL matches exactly and relative documentation links were checked.

## Backup

Pre-change source/data/docs/tests/scripts/root configuration backup: artifacts/reference-plans-1797265799410. SHA-256 manifest is included. Existing user browser storage was not cleared.

## Modified files

- `src/app/api/mock/floor-plan/spaces/route.ts`
- `src/app/api/mock/floor-plans/[buildingId]/[floorId]/route.ts`
- `src/features/editor/Editor.tsx`
- `src/features/editor/FloorCanvas.tsx`
- `src/features/editor/PlanGovernance.tsx`
- `src/features/editor/SpaceIdentityFields.tsx`
- `src/features/floor-plan/FloorPlanMap.tsx`
- `src/features/floor-plan/SpaceDetails.tsx`
- `src/lib/commercialDemo.ts`
- `src/lib/commercialWorkspace.ts`
- `src/lib/demoDataset.ts`
- `src/lib/editorGovernance.test.ts`
- `src/lib/spaceLineage.ts`
- `src/lib/validation.ts`
- `src/services/importExportService.ts`
- `src/stores/editorStore.ts`
- `src/types/editor.ts`
- `data/seed/full-demo-workspace.json`
- `docs/api/commercial-workspace.md`
- `docs/api/editor-workflow.md`
- `docs/api/floor-plan-by-location.md`
- `docs/api/floor-plan-spaces.md`
- `docs/api/README.md`
- `docs/CHANGELOG.md`
- `docs/database/demo-seed.sql`
- `docs/database/editor-data-model.md`
- `docs/database/postgresql-schema.md`
- `docs/database/postgresql-schema.sql`
- `docs/DEMO_DATASET.md`
- `docs/DEVELOPMENT.md`
- `docs/EDITOR_ACCEPTANCE.md`
- `docs/EDITOR_IMPLEMENTATION_REPORT.md`
- `docs/EDITOR_WORKFLOW.md`
- `docs/JSON_SCHEMA.md`
- `docs/README.md`
- `docs/README_FEATURES.md`
- `scripts/generate-demo-seed.mjs`
- `tests/editor-governance.spec.ts`
- `tests/editor.spec.ts`
- `tests/floor-plan-api.spec.ts`
- `tests/floor-plan.spec.ts`
- `README.md`

## Added files

- `src/lib/referencePlans.test.ts`
- `src/lib/referencePlans.ts`
- `data/seed/demo-v2-baseline.json`
- `data/seed/historical-v2.json`
- `data/seed/reference-plan-assets.json`
- `data/seed/reference-plan-layouts.json`
- `docs/database/migrations/003_reference_drawings.sql`
- `docs/REFERENCE_PLANS.md`
- `scripts/build-reference-assets.mjs`
- `tests/reference-plans.spec.ts`
- `public/plans/terminal-2-floor-2.png`
- `public/plans/terminal-2-floor-3-reference.svg`
- `public/plans/terminal-2-floor-3-west.png`
- `public/plans/terminal-2-floor-3-east.png`
- `public/plans/terminal-2-floor-4.png`
- `public/plans/terminal-2-pier-3.png`
- `public/plans/terminal-2-pier-4.png`
- `public/plans/terminal-2-pier-5.png`
- `docs/REFERENCE_IMPLEMENTATION_REPORT.md`
