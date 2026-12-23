# Tenant workflow implementation and verification

23 December 2026 correction: record displays remain original under UI-only TH/EN switching. Edit/Renew capture the latest stored record at open time instead of a potentially stale directory projection. Save still checks the captured expected version. A deterministic browser regression holds the old projection while changing the stored contact/deposit, verifies fresh Edit/Renew fields and confirms renewal retains the original record. Existing stale-open-form and PDF/renewal workflows remain regression coverage; no command/schema changes.

16 December 2026. Scope: the supplied Tenant directory, create/edit/renew dialogs, full detail, Contract/PDF, full-page PDF viewer and full lease history screens. Existing Next.js/React/TypeScript stack and libraries are retained; no packages were installed and no project was recreated.

## Before / after

| Finding | Impact | Change |
| --- | --- | --- |
| Unpaged tenant rows | Medium: long directory, inspector difficult to follow | Twenty-row mock pages, page reset on filter change, page-confined selection and all-matching CSV export. |
| No independent renewal workflow | High: no supported successor term/history relationship | Explicit renew command/form; new record/number and predecessor/root/reason. Original record is untouched. |
| Basic profile/contract form only | Medium: contact/deposit/alert/document data absent | Optional validated metadata, grouped forms, financial preview and document version metadata. Space/floor/contract number remain stable. |
| Printable summary without durable attached-PDF viewer | Medium: missing supplied document workflow | Validated local PDF storage, actual PDF.js rendering, page controls/thumbnails/zoom/download and retained replacement versions. No signing verification is invented. |
| Status-only current projections | High for renewals: a future Active successor could double-count its predecessor | Shared effective lifecycle for Directory, Viewer, Dashboard and Analytics, plus date-overlap checks for future bookings. |
| Separate tenant/plan mutation writes | Medium: partial local saves on storage failure | Lease client uses a fresh snapshot, expected source, shared lock and a journal for tenants, draft plan, receipt and audit. New staged PDF cleanup on failure. |
| Historical source IDs and fixtures distributed across views | Medium: incomplete full history navigation | Dedicated lineage-aware ledger/timeline and contract links, including explicitly read-only prior-use fixtures. Missing historical charges remain unknown. |

## File inventory

| Area | Files |
| --- | --- |
| Tenant UI | `src/app/tenants/page.tsx`, new dynamic `[tenantId]` detail/contract/pdf/history routes, `LeaseForm`, `LeaseRecordPage`, `LeasePdfViewer`, `src/app/lease-workflows.css` |
| Shared chrome | `src/components/AppChrome.tsx` (Leasing badge), `src/app/layout.tsx` (workflow CSS) |
| DTO/domain/commands | `commercialDemo.ts`, `leaseMetadata.ts`, `leaseLifecycle.ts`, `leaseWorkflows.ts`, `leaseClient.ts`, `leasePdf.ts` |
| HTTP mocks | `src/app/api/mock/leases/[resource]/route.ts`, `pdf-metadata/route.ts` |
| Cross-page projections | `commercialWorkspace.ts`, `commercialDashboard.ts`, `commercialAnalytics.ts`, `spaceContracts.ts`; `FloorPlanViewer`, `FullSpaceDetail`, `SpaceDetails`, `spaceData` |
| Fixtures/checks | `data/seed/lease-workflow-examples.json`, `src/lib/leaseWorkflows.test.ts`, `tests/tenants-workflows.spec.ts`, existing `tests/commercial.spec.ts` updated for explicit floor/record selection |
| Documentation | `TENANTS.md`, `api/leases.md`, `database/lease-data-model.md`, migration 006, baseline SQL/Markdown DDL, documentation/API indexes, JSON schema, feature guide, Dashboard/Reports/Import/architecture/development guides and CHANGELOG |

The original source, docs, data and test files were backed up **before edits** in `artifacts/tenants-workflow-1797390698006`. Its `manifest.json` contains **204 original file hashes**; all **204/204** backup copies were verified. `current-file-inventory.json` records files touched during this task. No Git reset, source deletion or remote publication was performed.

## Verification

- `npm run lint`: passed without warnings at the latest completed lint run.
- `npm run typecheck`: passed.
- `npm test`: **93/93** tests passed across 13 files (including ten new lease domain tests).
- Isolated production build using `.next-editor-verify`: passed; existing dev build is not overwritten.
- Full Edge browser suite: **69/69 passed**, including all five new Tenant/PDF/rollback/concurrency browser scenarios.
- SQL baseline/Markdown fenced DDL matched exactly; migration 006 is included verbatim. Local documentation links and final backup/modified-file inventory are checked before completion.
- Actual desktop/mobile screenshots under `artifacts/tenant-*.png` were inspected for directory density, grouped dialogs, history and PDF navigation. Verified actual PDF attach/view/page/zoom/download/reload/replacement, failed-storage rollback and stale-form/in-flight logo preservation.

The first targeted browser pass exposed an accessible logo-name regression and record-selection assumptions after newest-updated ordering; these were corrected. Test selection now explicitly identifies the floor/original contract. This does not remove regression assertions.

## Boundaries

No real backend, PostgreSQL instance, migration execution, authentication, payment, signed-document verification, secure object storage, notifications or physical device testing is claimed. Browser storage is device-local and can be cleared. LocalStorage rollback and Web Locks improve normal save consistency but are not a crash-proof transaction across IndexedDB/localStorage or a replacement for server concurrency. See the [workflow guide](TENANTS.md) and [DB transaction requirements](database/lease-data-model.md).


Final review additionally tightened stale-open-form detection, preserved independently updated logos, displayed contact/deposit/alert metadata in Full Detail, kept Tenant-specific draft details inspectable before publish, and aligned alias filtering with the paged API. Added a browser test for stale source and in-flight logo preservation, and a unit test for permitted profile corrections after geometry Merge. The final suite now contains 93 unit tests and 69 browser tests.
