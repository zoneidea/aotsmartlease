# Rollback of the latest implementation

Date: 14 December 2026 (Asia/Bangkok).

The commercial workspace expansion from the preceding request was reverted using its pre-change source/recovery backup. Restored 60 existing files and removed 44 newly added files from the active project. Earlier Editor, Viewer, Tenants, Reports, Admin and Merge/Split functionality is retained. Package declarations and the lockfile were restored; the added login, Dashboard, commercial workspace and security/business routes are no longer active.

Before rollback, all 104 affected files and the original baseline were archived in `artifacts/rollback-safety-20261214-160824.zip`. The working recovery copy and old generated verification/build files are under `node_modules/.cache/codex-rollback-20261214-160824`; the ZIP remains available if node_modules is reinstalled. Generated TypeScript/build files from removed routes were moved out of the active build cache.

Browser localStorage/IndexedDB and server demo state were not cleared. The rollback changes project files, not user-entered runtime data. Some unused installed dependency files may remain in node_modules; restored package.json/package-lock.json define the original dependency set.

The restored README and auxiliary configuration use the recovery copies documented by the preceding task. Documentation adds this rollback record and a change-log entry; other implementation documentation and SQL were restored to the prior version.

Validation after rollback:

- All 104 affected files were checked against the rollback manifest; restored files match the baseline, except for the required rollback documentation updates.
- ZIP contents were checksum-verified for all 104 pre-rollback files.
- Lint, TypeScript checking and production build passed. Build was run outside sandbox after sandbox denied creation of generated Next.js type directories.
- Original unit tests passed: 25/25. Original Edge E2E suite passed: 40/40, in 1.5 minutes, using a separate local production server.
- All 14 Markdown documents have valid relative links; original executable SQL matches the database Markdown DDL.
- Removed 10 empty directories from the reverted additions. The temporary test server was stopped.

Restart any existing development server and reload `/` to use the restored version. The added `/login`, `/dashboard` and `/workspace` pages are no longer part of the application.


## Data Import — 2026-12-16

Latest source backup: `artifacts/data-import-2026-12-16-1797356860852` (166 original files, all copies verified against manifest SHA-256). [Added/changed file inventory and restore cautions](DATA_IMPORT_IMPLEMENTATION.md). Browser import receipts and write journals are separate from this source backup. Database migration 004 is documentation only and has not been applied.


## Report catalog — 2026-12-16

Latest source backup: `artifacts/reports-2026-12-16-1797360291320` (186 original copies, verified hashes). [File inventory and restore context](REPORTS_IMPLEMENTATION.md). No database migration was executed; browser records were not reset.
