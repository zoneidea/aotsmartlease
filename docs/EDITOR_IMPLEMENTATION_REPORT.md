# Editor implementation report

Historical Editor v2 report. The subsequent [supplied-reference update](REFERENCE_PLANS.md) supersedes fixture counts/defaults here (187 spaces; Floor 2 reference by default). Original verification results below describe the earlier implementation.

Date: 14 December 2026 (Asia/Bangkok).

## Outcome

Extended the existing Next.js/React/TypeScript DEMO without a new project or runtime dependency installation. Added measured editing, containment, lock/identity protection, persistent draft versions and effective publications, cross-page refresh/navigation, complete illustrative location coverage, shared command contracts, PostgreSQL migration/seed and matching documentation. Browser-local data is retained. No deployment, remote push or production database connection was performed.

## Findings and changes

| Severity | Before | After / reason |
|---|---|---|
| High | Pixel-labelled Properties while references used metres | Metre Properties, separate geometric/rentable/contract area, preserved legacy coordinates |
| High | Canvas-only Lock and direct block removal | Domain/UI Lock checks, signing-reference guards and retired identity reservations |
| High | Save version and Publish were local-save/boolean operations | Revision conflict tokens, snapshots/reasons/effective dates, restore and immutable application publications |
| High | Changing drafts could change Viewer immediately | Published projection; explicit legacy fallback, navigation retains location |
| High | Multi-space lineage/area could duplicate rent or leasable totals | Contract descendant deduplication, one fixed-rent contribution per contract, summed/proportional rentable totals |
| High | New fixtures could introduce unrelated leases into a custom plan | Signing identity/history checks before supplying sample leases; history survives Merge |
| Medium | Two default locations and independent chart fixture | Eight scopes, full opt-in Floor 2, 12 completed-month snapshots, scoped billed aggregation and explicit source labels |
| Medium | No independent containment polygon | Business boundary separate from reference visibility/size; actual footprint validation |
| Medium | Imports and replacement lacked impact review | Confirmation/preview and portable backup before replacement |
| Medium | No editor command/database mapping | Shared schemas/gateway, error/ETag/idempotency conventions and additive SQL migration |
| Low | Verification could share mutable .next output | Isolated build/temporary server script; generated/recovery output excluded from checks |

## Verification

- Lint: passed without warnings on the final application changes.
- Type checking: passed.
- Unit tests: 47 passed across 7 suites, including legacy geometry and new measurement, containment, lock, revision, lineage, sample-preservation and rent-area conservation cases.
- Production build: passed using the isolated verification directory. Initial default .next build hit sandbox permissions; isolated output avoids sharing generated files with a running development server.
- Edge integration/E2E: 45/45 passed in 1.1 minutes against the final isolated production build, including Editor/Viewer/tenant/report/admin regressions. The runner stopped its temporary server.
- Markdown relative links and exact Markdown/SQL/migration equality are checked separately.
- PostgreSQL SQL: prepared, NOT executed; no PostgreSQL CLI/server was available. No real API, physical tablet or other-browser certification is claimed.

## API and database

Read [command contracts](api/editor-workflow.md), [data dictionary/migration](database/editor-data-model.md), [complete schema](database/postgresql-schema.sql) and [migration 002](database/migrations/002_editor_revisions.sql). New GET locations and plan-command POST complement the existing routes. Snapshot commands cover save/validation/history/detail/compare/restore/publish/published. Real backend must own current data, identity, authorization, transactions and receipts. Changing an API URL alone does not provide these services.

## Dataset and cross-page impact

The full pack contains 8 plan scopes, 55 current spaces and 45 lease records, with 12 monthly snapshots per scope. Floor 2 defaults to blank and is explicitly installable. Pier/Bus Gate assignments are DEMO assumptions. See [coverage/scenarios](DEMO_DATASET.md) and [impact/acceptance](EDITOR_ACCEPTANCE.md). Contract signing area/rate and historical snapshots are never recomputed from current geometry edits.

## Backup and recovery

Pre-change source/data/docs backup: `artifacts/editor-upgrade-2026-12-14T12-13-20-877Z`. Its backup-manifest.json lists files with SHA-256 checksums. Browser replacement downloads a separate plan JSON; this is not a full tenant/admin backup. Existing browser personal/workspace data was not reset by this task. Test browsers use isolated Playwright contexts.

## Remaining production work

Implement and contract-test the authenticated transactional backend and authoritative version/asset storage; execute migration/seed and validate triggers/FKs/coordinate conversion on a disposable PostgreSQL database first. Confirm survey coordinates and area-level assignments, contractual calculation/fiscal-year policies, access scopes, centralized audit retention, backup/restore and performance. Local snapshots can hit browser quotas and are not tamper-proof/crash-atomic server transactions. Hole-bearing shapes retain the existing unsupported/rejected representation. Approval workflow, billing engine, new Dashboard and live AR are outside this editor change.

## Modified existing files

- `src/app/api/mock/commercial/[resource]/route.ts`
- `src/app/api/mock/floor-plan/spaces/route.ts`
- `src/app/api/mock/floor-plans/[buildingId]/[floorId]/route.ts`
- `src/app/api/mock/space-operations/[action]/route.ts`
- `src/app/reports/page.tsx`
- `src/app/workspace-theme.css`
- `src/components/AppChrome.tsx`
- `src/features/editor/Editor.tsx`
- `src/features/editor/FloorCanvas.tsx`
- `src/features/editor/PlanBackgroundControls.tsx`
- `src/features/editor/SpacePartitionControls.tsx`
- `src/features/floor-plan/FloorPlanViewer.tsx`
- `src/features/floor-plan/FullSpaceDetail.tsx`
- `src/features/floor-plan/spaceData.ts`
- `src/features/floor-plan/SpaceDetails.tsx`
- `src/hooks/useAdminMaster.ts`
- `src/hooks/useCommercialDemo.ts`
- `src/hooks/useFloorPlanMock.ts`
- `src/lib/adminMaster.ts`
- `src/lib/commercialClient.ts`
- `src/lib/commercialDemo.ts`
- `src/lib/commercialWorkspace.ts`
- `src/lib/floorPlanApi.ts`
- `src/lib/spaceContracts.ts`
- `src/lib/spaceLineage.ts`
- `src/lib/validation.ts`
- `src/repositories/editorRepository.ts`
- `src/stores/editorStore.ts`
- `src/types/editor.ts`
- `docs/ADMIN.md`
- `docs/api/commercial-workspace.md`
- `docs/api/floor-plan-by-location.md`
- `docs/api/floor-plan-spaces.md`
- `docs/api/README.md`
- `docs/api/space-operations.md`
- `docs/architecture/mock-to-production.md`
- `docs/CHANGELOG.md`
- `docs/database/postgresql-schema.md`
- `docs/database/postgresql-schema.sql`
- `docs/DEVELOPMENT.md`
- `docs/JSON_SCHEMA.md`
- `docs/README.md`
- `docs/README_FEATURES.md`
- `tests/commercial.spec.ts`
- `tests/editor.spec.ts`
- `tests/facilities.spec.ts`
- `README.md`
- `package.json`
- `.env.example`
- `.gitignore`
- `eslint.config.mjs`
- `vitest.config.ts`
- `next.config.ts`
- `tsconfig.json`

## Added files

- `src/app/api/mock/locations/route.ts`
- `src/app/api/mock/plans/commands/route.ts`
- `src/features/editor/PlanGovernance.tsx`
- `src/lib/apiTransport.ts`
- `src/lib/demoDataset.ts`
- `src/lib/editorGovernance.test.ts`
- `src/lib/planCommands.ts`
- `src/lib/planDomain.ts`
- `src/lib/planGateway.ts`
- `src/lib/planVersions.ts`
- `docs/api/editor-workflow.md`
- `docs/database/demo-seed.sql`
- `docs/database/editor-data-model.md`
- `docs/database/migrations/002_editor_revisions.sql`
- `docs/DEMO_DATASET.md`
- `docs/EDITOR_ACCEPTANCE.md`
- `docs/EDITOR_IMPLEMENTATION_REPORT.md`
- `docs/EDITOR_WORKFLOW.md`
- `data/seed/full-demo-workspace.json`
- `data/seed/legacy-lease-snapshot.json`
- `data/seed/location-catalog.json`
- `tests/editor-governance.spec.ts`
- `scripts/generate-demo-seed.mjs`
- `scripts/verify-editor.mjs`
