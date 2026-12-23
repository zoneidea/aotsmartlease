# Tenants & Lease Contracts

## UI language and fresh form records

TH/EN changes interface labels and feedback only. Table/inspector values, statuses, Building/Floor/Zone names, dates, day-count suffixes, monetary units and imported/user-authored data keep their original display. See [language boundaries](LANGUAGE.md).

Edit and Renew read the latest browser-local lease when opening, so a recently saved record can be used before the directory projection finishes refreshing. That opening snapshot remains the expected version when saving; later concurrent changes still reject the stale form. Missing/unreadable records show a notice instead of opening an old copy. API commands, signing history and database fields are unchanged.

## Interaction responsiveness and destructive actions

Remove uses red text with a visible red outline and pale red surface, including hover. Full Detail, Edit Info, View on Plan, Renew Lease and Remove share the 36px command height used by Viewer/Editor actions; the footer no longer shrinks these commands to 28px. Pagination remains compact. Selecting a row and opening New Lease Contract reuse the current workspace projection; they do not reload the directory. Scoped rows, logos, occupancy lineage and vacant-space options are memoized by actual workspace/master/location inputs. Occupied descendant IDs are indexed once per plan instead of tracing every contract for every vacant block on each render. Search/status/expiry filters remain independent, and source changes still invalidate the projections and refresh the mock API. Create/edit/renew stale-write checks, signing IDs, audit and cross-page updates remain intact.

The shared Bangkok date helper reuses its `Intl.DateTimeFormat` instance; it formats the date supplied on every call and does not cache a calendar date. Lease-form close callbacks remain stable so unrelated parent updates do not reset the form's focus effect. No API fields, mock JSON contracts, persistence keys or database columns change for this optimization. Before/after Edge measurements and CPU profiles are recorded in `artifacts/tenant-interactions-1797408451485` with the source backups.

Local production-build measurements on 16 December 2026 used the same isolated Edge setup and seeded workspace, four row selections and two form opens per version with CPU profiling enabled:

| Interaction | Before | After |
| --- | --- | --- |
| Select a tenant row | 560–697 ms (mean 626 ms) | 44–61 ms (mean 54 ms) |
| Open New Lease Contract | 597–1,479 ms (mean 1,038 ms) | 89–156 ms (mean 123 ms) |

These are observational local samples, not a production latency guarantee. Selection/form opening issued zero directory requests in both measurements. The improvement removes client computation; server fetches still occur when workspace data or directory filters change. Lint, typecheck, 104 unit tests, full 73-test Edge regression and isolated build passed, including changes propagating to Reports/Dashboard/Viewer, stale forms and storage rollback.

Full Space Detail places the Contract/PDF and Full Lease History actions at the bottom of their cards. Both buttons span the available card width, keep the standard card padding below, and retain at least 14px separation from the content. The layout follows card height naturally on desktop and stacked mobile screens.

Updated 16 December 2026. This is a **DEMO DATA** workflow with browser-local storage and stateless mock HTTP APIs. No production backend, shared database, genuine signatures, payments or notification delivery is connected.

## Reference coverage

Reviewed the supplied documents under `docs/documents`, the previously extracted TOR/survey text and workbook in `artifacts/import-review`, existing API contracts and current seed models. TOR 4.7.2 covers the tenant directory/profile/contacts; 4.7.3 covers contracts, PDF documents and prior space use; 4.7.4 covers linked reporting; 4.7.8 covers the production audit target. Survey 3.2.1/3.3.1 informs the fixed rent, PTAX, TSC, minimum guarantee, revenue share and business-zone fields. The supplied screenshots guide layout. Their example amounts and signature/verification labels are not imported as facts.

## Screens and actions

| Screen | Implemented behavior |
| --- | --- |
| `/tenants` | Four scope KPIs, Terminal/Floor selectors, search, exclusive expiry bands, zoning/status filters, storefront inspector and CSV export. **20 rows per page**, previous/next and page count. Filters reset to page 1; inspector selection stays within the visible page. |
| New Lease Contract | Choose a vacant, visible, rentable block; enter company/shop/contact, dates, financial terms, deposit, alert preferences, logo and optional PDF. New records capture signing Space IDs/geometry. |
| Edit Info | Update profile, dates, agreed area, rent/financial terms, deposit, alerts, remarks and PDF. Space, floor and contract number remain fixed to protect historical/import references. Zoning/physical geometry are edited in Floor Plan Editor. |
| Renew Lease | Creates a **new contract record** linked to its predecessor/root. Choose a current descendant if the source was split/merged. Supply a unique new number, dates after the source end, financial terms and reason; optional new PDF. Old terms and old PDFs remain unchanged. One successor per predecessor; use the latest term for another renewal. |
| `/tenants/[tenantId]` | Full detail with profile/photo, recorded revenue, utility, space facts, rent calculation and linked history. Reuses the existing Space Detail. |
| `/tenants/[tenantId]/contract` | Contract summary, signing/current Space IDs, previous tenants, actual PDF attachment or explicit unsigned DEMO preview, version selector and Full Page link. |
| `/tenants/[tenantId]/pdf` | Real PDF rendering with page thumbnails, page number/previous/next, fit-width, 50–250% zoom and download of the original bytes. Thumbnail windows contain at most 12 pages. |
| `/tenants/[tenantId]/history` | Timeline, ledger, old/current Space IDs, renewal links, before/after command history, search/status filter and CSV export. Read-only prior-use fixtures are included and marked as historical examples. |

Directory KPIs/expiry counts use the **selected location scope**; text/zoning/status/expiry filters affect the table, inspector and exported directory. Export includes **all matching rows**, not only the current page. The API supplies the 20-row page; the existing unpaged directory remains available for compatibility and full export. Newly saved contracts are focused by contract-number search; clear the search to see the full directory.

## Lifecycle and relationships

- Renewal appends a term and preserves the original contract ID/number, signing area/shape, documents and imported revenue references. A future successor is `Scheduled`; it contributes no current rent/occupancy/forecast. On its start date it becomes operational if its stored status is Active/Expiring. Dates use the Bangkok business day, inclusive start/end.
- Ended records derive `Expired` without rewriting the saved signed term. Standalone Pending records can represent advance fit-out/pipeline; a future **renewal** Pending remains Scheduled. Changing a contract to Active before its start still leaves it Scheduled.
- Current metrics in Directory, Viewer, Dashboard and Reports use these shared effective-date rules. Unknown opening state, financial charges, historical revenue and missing actual PDFs remain unknown. Recorded past billed snapshots/imports are not recalculated by an edit.
- Commands validate unique case-insensitive contract numbers, existing floors/rentable blocks, date validity and overlap over current descendants, including future booked terms. An unrelated space cannot inherit an old contract ID. Merge/Split history remains searchable by original codes.
- Signed contract area can differ from the Editor geometry; editing it changes lease estimates, not the shape. Creating/status-changing leases updates affected **draft** plan blocks atomically with the tenant/event/audit writes. Existing published geometry stays immutable. Viewer and reports overlay current lease state onto their effective published plan; publish the changed plan to expose new/changed geometry.
- Per-lease alert preferences are stored for future notification processing. Directory/report risk bands still use 0–30, 31–60, 61–90 days. This demo sends no email/push notifications.

## PDF and browser data

- PDF up to **20 MiB / 200 pages**. File header, PDF parse, first page and page count are checked; the mock metadata endpoint calculates SHA-256. Encrypted/unreadable documents show an error before save.
- PDF bytes live in IndexedDB **`dmk-lease-assets` / `pdfs`** keyed by attachment UUID. The tenant DTO/localStorage/API contains metadata only. Upload selection is temporary until save; cancelling discards it. Replacing a PDF adds a new version and retains previous metadata and assets.
- No PDF links or JavaScript annotations are executed by the canvas viewer. An actual attachment is never replaced silently by a demo preview when its local bytes are missing. A restored attachment must be selected in Edit Info. Clearing browser storage removes local files.
- A generated four-page PDF is clearly labelled **DEMO DOCUMENT — NOT A SIGNED CONTRACT**. Its text generator uses ASCII (unsupported characters show `?`); real uploaded PDFs preserve their own Unicode fonts/content. No digital verification is claimed.
- Profile logos retain the existing compact WebP workflow. LocalStorage keys remain `dmk-tenants-v1`, scoped plan keys and audit key; **`dmk-lease-events-v1`** adds operation receipts with actor/time/reason and before/after metadata snapshots.
- Lease commits share the Editor/Import browser lock, compare the fresh workspace and expected record, then journal tenant, draft plan, receipt and audit writes. A synchronous write failure rolls these keys back; newly staged PDF assets are removed on failure. IndexedDB and localStorage cannot provide a crash-proof cross-store transaction, and fallback environments without Web Locks cannot guarantee cross-tab exclusion. A real database transaction is required in production.

## Integration boundary

Existing Import templates remain compatible: their updates spread the existing tenant first, preserving optional contact/deposit/document/renewal fields. Import does not upload PDF bytes. New workflows use `/api/mock/leases/*`; the legacy tenant-change endpoint remains for existing consumers. Neither endpoint stores shared server data. Tenant is a flattened demo DTO per contract term; the proposed DB separates mutable tenant profiles, leases, signing snapshots, document assets and renewal relationships.

See [API](api/leases.md), [database mapping](database/lease-data-model.md), [verification inventory](TENANTS_IMPLEMENTATION.md). No SQL has been executed or source pushed remotely.

Full history ledger also uses 20-row pages; its export covers all matching records. Directory rows show the contract number to distinguish predecessor and successor terms sharing a Space ID.


Contract-specific Tenant detail reads the current draft geometry so a newly leased draft block is inspectable before publication. The standalone Viewer/Space Detail still respects effective published geometry. Open forms retain the source DTO captured at opening: another tab's business changes reject stale saves. Unedited logos are merged from the freshest browser records, including logos changed while the mock command is in flight. Explicit replacement/removal remains the user's intended logo change.
