# Data Import implementation and review record

Date: 2026-12-16, Asia/Bangkok. This extends the existing Next.js/React/TypeScript browser demo; no new project, real backend, database deployment or Git push was created.

## Backup

Before changing source, copied the existing src/docs/data/scripts/tests and root configuration into `artifacts/data-import-2026-12-16-1797356860852`. All **166 original copies** match the SHA-256 values in its manifest. Restore selected original paths from this directory if rolling back; new files listed below did not exist in the backup. Do not blindly restore browser-local records or remove existing custom plan/contract data. The browser import operation has a separate write journal for transaction-like failure rollback.

## Added files

| Area | Files |
| --- | --- |
| Pages/styles | `src/app/data-import/page.tsx`, `src/app/data-import/sample/page.tsx`, `src/app/data-import.css` |
| Mock API | `src/app/api/mock/imports/[action]/route.ts` |
| Model/validation | `src/lib/importSchemas.ts`, `importFiles.ts`, `importEngine.ts`, `importSignature.ts`, `operationalData.ts` |
| Browser/shared projections | `src/lib/importClient.ts`, `importProjections.ts` |
| Fixtures | `scripts/generate-import-examples.mjs`, `data/seed/import-example.json` |
| Tests | `src/lib/dataImport.test.ts`, `tests/data-import.spec.ts` |
| Documentation/database | `docs/DATA_IMPORT.md`, `docs/api/data-import.md`, `docs/database/data-import-model.md`, `docs/database/migrations/004_data_import.sql`, this record |

## Updated files

- Navigation/theme: `src/components/AppChrome.tsx`, `DemoPageFrame.tsx`, `src/app/layout.tsx`.
- Commercial projections: `src/lib/commercialWorkspace.ts`, `commercialClient.ts`, `commercialDashboard.ts`; `src/app/api/mock/commercial/[resource]/route.ts`; `src/app/reports/page.tsx`, `src/app/dashboard/page.tsx`.
- Viewer insights: `src/lib/floorPlanMock.ts`, `src/hooks/useFloorPlanMock.ts`, `src/app/api/mock/floor-plan/spaces/route.ts`, `src/features/floor-plan/FloorPlanViewer.tsx`, `FullSpaceDetail.tsx`, `SpaceInsights.tsx`.
- Admin: `src/app/admin/page.tsx` adds a query-based Audit Log destination for the new link.
- Dependency/fixture integration: `package.json`, `package-lock.json` declare ExcelJS; `scripts/generate-demo-seed.mjs` also generates import examples. ExcelJS is used server-side; source documents were read with already installed tools and left unchanged.
- Guides/indexes: root README, docs README/feature inventory/development/admin/dashboard/JSON storage/API inventory/commercial/floor-insight documentation/CHANGELOG/ROLLBACK; full database SQL and its Markdown copy.

## Review decisions

- File selection and schema preview are read-only. Commit revalidates rows and workspace, with explicit update/skip/warning decisions. Conflicting meter ordering, duplicate IDs, invalid dates/numbers and formula cells do not slip through partial imports.
- Contract imports preserve existing signing IDs/geometry, backgrounds and publication snapshots. Status changes reach current descendants. Unrelated latest tenant logos are merged at the final local write, so a logo updated while the API is pending is preserved.
- Revenue sources are selected with precedence against frozen DEMO allocations, rather than added twice. Current forecast remains contract fixed rent. Imported receipts/sales are separate reported values. Missing new-month vacancy is unknown.
- Viewer shows original source records in historical Full Detail as well as allocations to current descendants; meter cards label source Space ID. The ledger itself is never rewritten by Merge/Split. See [allocation limits](DATA_IMPORT.md).
- Unknown utility geometry stays null/empty. No utility routes, consumption tariff or first-reading consumption are fabricated.
- Receipts retain row issues and before/after values, plus audit events. Quota errors roll back all touched localStorage keys. Bad saved ledgers are preserved and reported. Browser storage/Web Locks are not substituted for production database concurrency or authenticated RBAC.

## Validation record

- Source reference documents inspected read-only; original files remain unchanged. Excel templates round-trip through a real XLSX parser, not renamed CSV.
- Lint and TypeScript checks pass. All 74 unit tests pass, including parser/validation/source history/idempotency/shared projections/meter rules.
- Isolated production build passes. The complete existing-and-new Edge browser/API suite passed 60 tests. After final hardening, the targeted import suite passes 5 tests, including concurrent logo preservation and the Audit Log destination.
- Desktop/mobile screenshots reviewed in `artifacts/data-import-review/`; no horizontal page overflow at 390 px. Header/menu remain available while scrolling. Wide data tables scroll within their cards.
- New documentation links checked; complete SQL matches its Markdown SQL fence exactly. Backup copies verified 166/166. SQL was **not executed**; PostgreSQL/backend integration and infrastructure tests are outside this mock-only task.

The isolated runner builds `.next-editor-verify` and uses port 3215 without replacing the user's dev server/build. Exact commands: `npm run lint`, `npm run typecheck`, `npm test`, `node scripts/verify-editor.mjs --build`, and final targeted `node scripts/verify-editor.mjs --build tests/data-import.spec.ts`.
