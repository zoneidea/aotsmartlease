# Project change log

## 2026-12-23 - Remove the Viewer background grid

- Replaced the always-rendered Viewer SVG grid with a plain light plan surface for rectangular and custom-outline backgrounds. Viewer presentation is independent of the Editor grid toggle; Editor drawing/snap/scale settings remain unchanged.
- Preserved uploaded/reference images and their opacity, boundary outlines, raised shops/Facilities, selection and zoom/pan. No persisted plan, API, mock fixture or database changes.
- Backed up three originals under artifacts/viewer-no-grid-20261223. Lint, typecheck, 146/146 unit tests, isolated production build and 25/25 related Edge tests passed, covering reference plans, selection/stacking, zoom/pan/pinch, Merge/Split and read-only language switching. Reviewed before/after screenshots: the empty Viewer plan surface is plain, with no generated grid. All 335 documentation links and the diff check passed. Verified guarded backup hashes without restoring source; no GitHub push.

## 2026-12-23 - GitHub main publication snapshot

- Prepared the pending UI-only TH/EN feature, fresh Tenant Edit/Renew record handling, pinned Reports toolbar, regression tests and current guides for publication to zoneidea/aotsmartlease on main, following the user's push request.
- Fetched origin/main and verified no divergence. All 61 pending source/test/document files matched their final verified snapshots before this publication note. Reused the recorded passing lint/typecheck, 146-unit-test production-build validation and scoped Edge regressions; runtime source is unchanged for publication.
- Checked the diff and retained build output, local environment values, recovery archives and test artifacts outside the source snapshot. Publication changes no API, data or database schema. Remote commit verification is performed after pushing as described in GITHUB_PUBLISH.md.

## 2026-12-23 - Pin the report toolbar below shared navigation

- Kept Reports title, period selector and Export actions pinned below the shared brand/navigation while scrolling, as confirmed by the user. Other pages retain their existing header behavior.
- Grouped Reports chrome/toolbar into one sticky wrapper and measured its responsive height for the desktop report-menu offset, including TH/EN wrapping. Print/PDF hides the wrapper. No API, mock data, storage or database changes.
- Backed up five affected files under artifacts/report-toolbar-sticky-20261223. Lint, typecheck, 146/146 unit tests, isolated production build and 20/20 Edge report/commercial/language regressions passed. Scroll checks verify the toolbar stays directly below navigation, Export buttons remain in view at 1440px/390px and the desktop report menu clears the toolbar. Print/PDF and all 11 report views passed; reviewed desktop/mobile scrolled screenshots. Catalog validation, all 335 documentation links and affected-file whitespace checks passed. Verified guarded rollback hashes without restoring source; no GitHub push.

## 2026-12-23 - Restrict TH/EN switching to website UI

- Removed record-value translation across Viewer/Editor, Tenant/detail/history, Reports/Dashboard, Import and Admin. Building/Floor/Zone/role names, status values, utility/audit data and record dropdown captions now remain original, including values that match UI keys such as Save or History.
- Normal UI translation now uses exact message keys with verbatim parameters; known validation/notices use a separate feedback path. Generic details/tables translate headings instead of cells. Fixed data formatters preserve existing date, number and currency presentation in both languages. Browser preference/state behavior, API/mock fixtures and DB schema are unchanged.
- Browser regressions exposed leftover translated day-count suffixes and a directory-refresh race when opening Renew immediately after saving. Record suffixes/placeholders remain original; Edit/Renew now capture the latest stored lease at opening while preserving stale-open-form rejection. Added a deterministic old-projection/fresh-record regression and updated Tenant guides; no API command or DB fields changed.
- Backed up current source/docs under artifacts/ui-language-only-20261223; updated the language guide, feature inventory, storage dictionary, database boundary and Tenant guides. No GitHub push.
- Verified final lint/typecheck, 146/146 unit tests (21 files), production build, 1,806 paired catalog entries and 1,278 marked UI literals. The initial complete 102-case Edge run passed 100 cases and exposed the two issues above; after correction, a fresh production build and all 26 scoped language/Tenant/commercial/report regressions passed, including all nine language cases, immutable renewal/PDF workflows, old-projection/fresh-record opening and stale-open-form protection. Reviewed Thai desktop/phone screenshots; all 335 relative documentation links resolve. Guarded backup verification covers 179 originals and no new source files; no rollback was run. Restored the generated build route reference to its original tracked content.

## 2026-12-23 - Thai / English interface across the workspace

- Added a TH/EN header switch, shared React subscriptions, browser preference persistence/cross-tab synchronization and localized document language/title. English remains the default; switching retains in-progress component state.
- Localized shared navigation, Dashboard, Editor/Facilities/history/validation, Viewer/detail tabs, Tenants/create/edit/renew/history/PDF controls, all 11 Reports, Import/schema/validation/sample screens and Admin modules. Thai dates retain Gregorian years; numeric business values, IDs, user-authored names, original PDFs and standard import/API identifiers remain intact. Locale labels do not become select values.
- Added 1,796 paired English/Thai catalog entries, a static coverage/encoding/placeholder checker and translation/store/formatting unit and browser regressions. Only the independent dmk-language-v1 browser preference is new; no endpoint/DTO/mock/SQL migration or package changes. Business storage observers ignore this preference so cross-tab switching does not invalidate Import previews or reload business inputs. Source/docs were backed up before editing under artifacts/bilingual-ui-20261223. No GitHub push performed.
- Verified lint, typecheck, 146/146 unit tests (21 files), production build and a complete 100/100 Edge regression run. After protecting 15 additional raw display fields (schema examples, free-form notes/details, credits and identifiers), rebuilt and reran all seven language cases: 7/7 passed, including exact Active schema examples, source Space ID/typed name Save, canonical Service/Pending values, unchanged Viewer storage and a language storage event retaining a validated Import preview. Covered nine main/nested routes, all 11 reports, persistence, cross-tab form state and phone navigation. Reviewed desktop/phone Thai screenshots; all 334 relative docs links resolve. Finalized backup/rollback hashes without restoring source. Generated build route references are restored to their original tracked content.

## 2026-12-23 - Simplify shared headers and expand Viewer map space

- Removed Terminal/location and view badges from the shared brand bar on all pages, retaining DMK, DEMO DATA, navigation and workspace-level location controls.
- Added keyboard-accessible Hide filters / Show filters in Viewer above 760px. The map uses the released width without resetting filters; mobile Filters/Map/Details still work after resizing. Collapse state is temporary and adds no API/mock/storage/DB fields.
- Removed the legacy draft preview banner from Viewer and its Full Space Detail while preserving fallback source metadata and the warning for future-only/no effective publications. Backed up nine originals under artifacts/viewer-header-filters-20261223 before edits; the new browser regression file is tracked for guarded rollback.
- Verified lint, typecheck, 140/140 unit tests (20 files), isolated Next.js production build and 30/30 related Edge browser tests. Covered shared headers across eight routes, desktop map expansion at 1440/1000/780px, retained filters/storage, keyboard toggle, desktop/mobile resizing, future-only publications, gestures, contracts, reports, Admin and Merge/Split. Fixed mobile toggle CSS precedence against shared command styles; the complete 30-test rerun passed. Reviewed the collapsed-map screenshot and checked all 326 relative docs links. Generated build route references were restored; no dependencies or database changes.

## 2026-12-23 - Concave-room left/right and lower/upper surface stacking

- Replaced whole-block Viewer painting with ground shadows, wall bands and roof planes. On Floor 2, LAD-201-02/03 roofs cover the L-shaped LAD-201-01 upper-bar wall while the L's left-stem roof covers their left wall. Custom heights split only intersecting projected volumes at neighboring roof levels; fixed footprints/Editor order stay unchanged.
- Preserved roof buttons, labels, Zone/cyan outlines, pins and map gestures. Visible wall/base hover and clicks resolve to the same space without extra keyboard stops. Reused the existing extrusion geometry for curved/rotated wall bands. No API/mock/DB/persisted fields changed; Facilities keep their underlay behavior.
- Backed up nine current originals under artifacts/viewer-surface-stacking-20261223 and track two new helper/test files for guarded rollback. Lint/typecheck, 140/140 unit tests (20 files) and isolated production build passed. All 17 distinct related Edge scenarios passed: 16 in the first run, then both Floor 2 100%/150% cases passed after keeping the zoomed test probe inside the viewport. Verified actual SVG roof/wall hit ownership in both directions, wall hover/click selection, labels, gestures, references, Facilities and publication/history with unchanged saved plan data. Reviewed both screenshots; all 326 documentation links resolve. Original backup hashes and guarded rollback were verified without restoring files.

## 2026-12-23 - Fit Viewer labels inside concave room footprints

- Fixed Floor 2 LAD-201-01: its bounding-box midpoint was in the L-shaped notch, placing the ID outside the usable roof. Added memoized interior label fitting, expiry badge reservation and a roof clip. Rectangles, rounded/curved shapes, concave U/L rooms and rotated geometry retain readable in-roof labels without changing footprints or business data.
- Reused the existing polygon interior-point utility via an export; Facility placement behavior is unchanged. No API/mock/DB/persistence fields added. Backed up six originals under artifacts/viewer-concave-labels-20261223 with two new helper/test files tracked for rollback. Lint/typecheck, 134/134 unit tests (19 files), isolated production build and 16/16 related Edge browser tests passed. Real Floor 2 labels 01–07 stay inside SVG roofs, avoid expiry dots and retain click selection/local data. Reference plans, colors, stacking, gestures, Facilities and publication/history passed. Reviewed floor-2-labels.png; all 326 documentation links resolve. Backup hashes and guarded rollback were checked without restoring files.

## 2026-12-22 - Restore cyan borders for selected Viewer blocks

- Selected roofs retain a cyan #03a9f4 2.4px outline and location pin after pointer/focus exit. Cyan takes precedence over Zone hover/focus colors; selection changes transfer the outline to the new space. Resting unselected roofs remain borderless, with Zone-colored hover/focus outlines.
- Presentation only: existing selected state/outline reused, no API/mock/DB/storage fields changed. Backed up five current originals under artifacts/viewer-selected-cyan-20261222 and updated the guide/inventory. Lint/typecheck, 129/129 unit tests (18 files), isolated production build and 14/14 related Edge browser tests passed. Verified cyan persistence/precedence, pointer/keyboard selection transfer, unselected hover/focus, Admin colors, map gestures/stacking and publication/history. Visually reviewed the selected-block screenshot; all 326 documentation links resolve. Original backup hashes and guarded restore were checked without restoring files.

## 2026-12-22 - Viewer Zone borders only on hover or keyboard focus

- Removed permanent colored roof/base frames and the cyan selected-space outer ring. Roofs retain exact Zone fills with thin white joins; existing walls retain their depth shading. Exact Zone border colors appear as 2px non-interactive overlays only on hover-capable pointer hover or visible keyboard focus. Selection alone retains the location pin.
- Hover/focus exit hides the border, including after selection; Admin changes update hover-border colors. Half-depth defaults, stacking, map gestures, Facilities, geometry, publications and persisted data remain. No API/mock/DB fields or SQL changes required.
- Backed up six current originals under artifacts/viewer-hover-borders-20261222 and updated the presentation guide/feature inventory. Lint/typecheck, 129/129 unit tests (18 files), isolated production build and 15/15 related Edge browser tests passed. Verified hover/focus entry/exit, exact Zone/legacy colors, selected pin without a persistent border, Admin color updates, map gestures/stacking, Facilities and publication/history. Visually reviewed the default/hover screenshots; all 326 documentation links resolve. Original backup hashes and guarded restore were checked without restoring files.

## 2026-12-22 - Halved visual depth while retaining 100% sample defaults

- Viewer standard depth is canvas.width/300, exactly half the previous /150. Shops, Facilities and selection anchors share it; 100% controls and stored height mapping (22=100%) remain.
- Removed footprint-dependent height overrides from generated reference plans. All eight sample scopes/187 active blocks now start at 100%. Normalized 204 heights in full-demo-workspace.json and 372 source/display heights in demo-seed.sql to 22, with all non-height content unchanged. Existing browser drafts, immutable publications and contract/version records are retained; no SQL executed or schema fields added.
- Backed up 14 originals under artifacts/viewer-half-default-20261222 before edits. Updated API/example, data, user and DB docs. Lint/typecheck, 129/129 unit tests (18 files), isolated production build and 17/17 related Edge browser tests passed. Verified all eight floor-plan API samples/187 blocks at 100%, halved standard depth for shops/Facilities, custom height/flat/reset, immutable publications, stacking hit tests, reference geometry and Merge/Split history. Reviewed the screenshot; all 326 documentation links resolve. Exact comparisons confirm JSON/SQL fixture content outside elevation metadata is unchanged. Backup hashes and guarded restore were checked without restoring files.

## 2026-12-22 - Uniform Viewer elevation and left-over-right stacking

- Shop/Facility defaults now share canvas.width/150 roof depth, independent of footprint size. Existing shop geometry.extrusionHeight remains 22=100%, with linear custom height and zero/flat support. Exact Zone fills/borders and selection pins remain.
- Added shared Editor elevation number/slider controls (0–300%), Default height and Flat for shops, retaining locks/undo/redo/Save/publications and the existing Facility controls. No endpoint/DTO/SQL column added; API examples, JSON and DB mapping document reuse of existing source/style JSON.
- Fixed side-by-side paint order so a short left shop covers a taller right neighbor; lower-over-upper stacking remains. Footprints, identities, contracts and financial metrics stay fixed. Backed up 16 current originals under artifacts/viewer-uniform-elevation-20261222, preserving prior changes, with three added source/test files tracked for guarded rollback.
- Lint/typecheck, 128/128 unit tests (18 files) and isolated Next.js production build passed. The 34 existing related Edge scenarios passed; the new elevation workflow passed after test harness corrections, for 35 distinct passing checks. Verified uniform shop/Facility roofs, unequal adjacent-block stacking/hit tests, lock, undo/redo, API height round trip, flat/reset, draft/publication isolation, reference plans and Merge/Split history. Reviewed the screenshot; all 326 relative documentation links resolved. No dependencies or SQL migration added.

## 2026-12-22 - Exact Zone colors and borders in Floor Plan Viewer

- Shop roofs now use the configured Zone master fill and border directly at full opacity, with a consistent 2px border. Removed pale-fill and white/blue-border overrides. Unmatched legacy zones retain saved block colors; darker side walls retain depth.
- Hover, keyboard focus and selection use a separate cyan outer ring behind the Zone border, retaining the location pin and map interactions. Existing Admin settings supply the colors; no API/mock JSON/database/storage fields changed.
- Backed up six current files before edits under artifacts/viewer-zone-colors-20261222, preserving the prior Facility changes. Lint, typecheck, 123/123 unit tests (17 files), isolated Next.js production build and 16/16 related Edge browser tests passed. Verified exact master colors, legacy fallback, hover/focus/selection, Admin color updates, unchanged saved plans, map gestures/stacking, Facilities and Merge/Split history. Reviewed the Viewer screenshot. All 318 relative documentation links resolved; six original backup hashes verified. Early verification attempts stopped with host memory exhaustion; checks passed after memory became available, with reduced native worker settings for the build. No permanent build configuration changes were needed.

## 2026-12-22 - Framed Facility symbols and adjustable Viewer elevation

- Viewer amenity symbols now use full rounded colored frames with padded white glyphs, consistent with Editor. Updated the unisex restroom glyph to two people. Custom silhouettes retain their footprint and can show the framed icon via Properties.
- Added optional Facility.elevationPct (0–300%, omitted/default 100) and synced Properties field/slider/reset/flat controls. The default follows the same shallow-roof formula as shops; explicit percentages scale it linearly. Icons, boundaries and custom shapes are raised in Viewer while Editor retains its 2D footprint. Existing published/draft, undo, duplicate, shape trace and financial separation remain.
- Existing mock plan command validation/round trips, example JSON and DB JSONB style mapping document the new field; no SQL migration/package changes. Backed up current files under artifacts/facility-badges-elevation-1797876262993 before changes. Lint, typecheck, 123/123 unit tests (17 files), isolated Next.js production build and the final full Edge regression (83/83) passed. Framed white glyphs, rounded frames, default/legacy elevation, adjustable/flat roofs, fixed bases, custom shapes, API round trips and draft/publication isolation were verified. The Viewer screenshot was visually reviewed. Backup hashes verified 15/15; all 318 relative documentation links resolved. No dependencies or SQL migrations were added. Initial run had one Viewer detail-loading timeout; the clean full rerun passed 83/83.

## 2026-12-22 - Assisted Facility image outlines and editable templates

- Added local image-region tracing with preview, gap/threshold/simplification controls, editable points and explicit template fallback; five rounded presets work without a background. Confirmation preserves calibrated placement and rejects stale source changes. Cancel and modal keyboard actions do not mutate the plan.
- Optional normalized Facility.shape data is validated/preserved by existing plan command mocks, JSON exchange and versioned publication. Editor renders editable silhouettes; Viewer renders published flat facilities below rental blocks. Facilities remain outside occupancy/revenue/Space ID calculations. Documented reuse of existing map_features JSONB; no SQL migration or packages required.
- Backed up current files before changes under artifacts/facility-trace-1797872471505, preserving the preceding Viewer UI and API recovery edits. [Guide, API/DB links and rollback](FACILITY_SHAPES.md). Lint/typecheck and isolated Next.js production build passed; 119 unit tests across 16 files passed. Full Edge regression passed 82/82; after the final Viewer label/status refinement, all 17 Facility/Viewer/history scenarios passed again. Desktop/mobile screenshots were visually reviewed; no page errors or horizontal overflow occurred in the isolated visual review. All 318 relative documentation links resolved. Original backup hashes and the guarded rollback helper were checked without restoring files. No dependencies or SQL migrations were added.

## 2026-12-21 - Shallow Viewer blocks and selected-space location pin

- Reduced display-only extrusion to a shallow 10–16% of the shortest footprint side. Saved heights/geometry, Editor controls, zone master colors, fixed bases and lower-over-upper / left-over-right ordering remain unchanged.
- Selected roofs use a cyan outline/glow and a cyan/white pin that follows selection, stays upright and retains its screen size during zoom. The marker cannot intercept map gestures and disappears when no filtered space remains. API/mock/DB fields and browser-local persistence are unchanged.
- Backed up eight originals under artifacts/viewer-low-blocks-1797870262632 before editing, including prior uncommitted changes. Added a guarded file-level rollback helper and [presentation guide](VIEWER_BLOCK_PRESENTATION.md). Lint, typecheck and isolated Next.js production build passed. Unit tests: 113/113 across 15 files. Relevant Edge Viewer/reference-plan browser regression: 12/12, covering all reference scopes, overlapping roofs, selection, desktop/mobile navigation, touch gestures and Merge/Split history. Desktop and mobile screenshots were visually reviewed; the selected pin measures about 25.5 x 33.5 CSS px on both, and the 390px mobile viewport has no horizontal overflow. Backup hashes verified 8/8 and rollback helper PowerShell syntax validated without restoring files. All 300 relative documentation links resolved.

## 2026-12-17 - Diagnose hosted HTML/API failures and recover read-only queries

- Shared API response validation replaces raw JSON syntax errors with HTTP status and Cloudflare request ID diagnostics. Existing structured errors remain readable. Commercial read queries retry at most once on transient network/server failure; writes never auto-retry. Failed reports/Dashboard show unavailable and clear stale results; export remains disabled. Browser persistence, DEMO labels and data contracts remain intact.
- Live inspection: Dashboard, Reports and their workspace POSTs succeeded; 12 further read-only analytics POSTs returned 200 JSON. The screenshot's initial Dashboard Internal Server Error was not reproduced; its root exception requires Cloudflare logs. No adapter changes, push or remote deployment performed.
- Backed up 14 originals with SHA-256 manifest under artifacts/api-response-recovery-1797496646368. Added transport unit cases and browser recovery regressions. Lint and typecheck passed; 112/112 unit tests (15 files) passed; isolated Next.js production build in .next-editor-verify passed; full Edge integration/UI regression passed 78/78 (including three new API recovery cases). Backup hashes matched 14/14 originals; all 295 relative documentation links resolved. git diff --check passed. No dependencies, deployment configuration or database schema changed. [Findings and operator checks](HOSTED_API_TROUBLESHOOTING.md).

## 2026-12-16 - Publish accent update and package identity

- Prepared the latest Publish demo/All contracts color changes and their documentation for GitHub main. Preserved the coordinated package name change to aotsmartlease in package.json and both root lockfile records; dependencies, scripts, runtime/API/database behavior are unchanged by the rename.
- Backed up the six current files under artifacts/github-color-publish-1797431369835 before publication preparation. The local receipt records the verified commit and checks after pushing.

## 2026-12-16 - Publish and All contracts accents

- Matched Editor Publish demo to the turquoise reference (#2dd4d4, dark text/icons and teal border). Viewer All contracts now uses the shared #03a9f4 accent when selected, with a pale inactive state and matching hover shades. Existing control sizes, counts and actions are preserved. No API/data/database changes.
- Backed up four originals before editing under artifacts/publish-filter-colors-1797430342945 (4/4 hashes verified). Lint, typecheck, 104 unit tests, isolated production build and two focused browser regressions passed. Direct Edge checks confirmed Publish normal/hover colors and its existing workflow, unchanged Save color/36px height, All contracts selected/inactive/hover colors and filter reset with its count retained. Screenshots and verification JSON are saved with the backups.

## 2026-12-16 - GitHub publication preparation

- Reconnected the workspace to the existing zoneidea/aotsmartlease main history. Added root Build ZIP and local environment exclusions while retaining .env.example; source, fixtures, tests, documentation and assets remain included. Added publication guidance and its index link. No runtime/API/database changes.
- Backed up .gitignore and documentation originals under artifacts/github-publish-1797414562984. High-confidence credential-pattern scans found no matches in publishable text or the staged index. Lint, typecheck, all 104 unit tests and the isolated production build passed before commit. The prior full 75-test browser run and latest two focused Drawing/Editor checks remain recorded in their feature entries. Publication changes affect only Git exclusions/documentation; the remote commit identity is retained in the local receipt after pushing.

## 2026-12-16 - Four-column Drawing action tiles

- Arranged Undo/Redo/Snap/Grid and Rotate/Resize/Duplicate/Delete in four columns and two rows. Tiles are 60px high with 18px icons and 10px labels, with wrapping on narrow sidebars. Preserved existing cyan active state, red Delete and disabled colors. API, data and database are unchanged.
- Backed up four originals under artifacts/drawing-four-columns-1797412013778 before editing (4/4 hashes verified). Lint, typecheck, 104 unit tests, isolated production build and two focused browser regressions passed. Bounds/colors checked at 1440px and 1100px; Editor rotate/resize/duplicate/delete behavior passed. Screenshots retained with the backups.

## 2026-12-16 - Readable Drawing actions and scoped workspace reads

- Drawing actions use a two-column 44px tile with icon and label fully visible, rather than compressing stacked content into the generic 28px icon-only height. Main drawing tiles and 36px command groups are preserved.
- Removed the implicit Floor 1 geometry read from Admin and resource pages. Admin uses its master hook; commercial resources use a complete local workspace hook, while selected-floor screens retain location loading. Existing event refresh, errors/retry, local persistence and published/draft semantics remain. The default local seed now matches API seed metadata without replacing saved plans. Endpoint/payload/database schemas are unchanged.
- Backed up affected originals under artifacts/editor-workspace-loading-1797411247916 (14/14 hashes verified). Lint, typecheck, 104 unit tests, isolated production build and full 75/75 Edge regression passed. New checks block geometry lookup requests while opening all eleven reports, six Admin modules, Dashboard, Tenant directory/contract/history/PDF and Import: zero implicit lookups, all screens remain functional. Drawing action icon/label bounds passed at 1440px and 1100px. Cross-page updates, publication/draft isolation, stale writes and rollback tests passed. All 287 local documentation links were valid; no SQL execution or packages added.

## 2026-12-16 - Equal command heights and restored Remove outline

- Replaced the 36px-primary/32px-secondary split with a shared 36px command height, equal horizontal padding, border-box sizing and 16px icons. Removed the Tenant footer's 28px override; Viewer footer, Editor Properties, page bars and text-bearing Editor header commands align. Dense table controls/navigation and icon-only commands retain 28px.
- Restored Tenant Remove's visible red border, pale red surface and hover border. Removed its legacy borderless/small-text rule. No API, data or database changes.
- Backed up seven affected files before editing under artifacts/control-sizing-1797409668988 (7/7 original hashes verified). Lint, typecheck, 104 unit tests, isolated build and 32 relevant browser regressions passed. After the final equal 10px horizontal-padding adjustment, rebuilt and reran the shared control regression successfully (1/1).
- Measured 227 rendered command controls across 33 desktop/mobile views: Dashboard, Viewer/detail, Editor, Tenant directory/detail/contract/history/PDF, all eleven reports, Import/sample and six Admin modules. Standard/compact heights and fonts matched; Editor Properties commands share one row at 1440px, five mobile views have no horizontal overflow, and Remove's outline remains visible normally and on hover. Screenshots and JSON measurements are saved with the backups. Read-only Admin Audit has no command buttons; mobile Viewer checks activate Details before measuring its footer.

## 2026-12-16 - Semantic controls and responsive Tenant interactions

- Editor Delete and Tenant Remove use red text; shop/facility Properties Save uses shared cyan. Selected Viewer information tabs use #03a9f4 and white text. Corrected destructive action selector priority over shared secondary styles.
- Profiled slow Tenant interactions: the shared business date helper repeatedly constructed Intl formatters inside nested availability scans. Reused the formatter, indexed operational descendants per plan, memoized workspace/location projections and kept the form close callback stable. API/data/database contracts, local persistence, audit and write conflict guards are unchanged.
- Source/docs backed up under artifacts/tenant-interactions-1797408451485 (15/15 original hashes verified; 11 affected files). Lint, typecheck, 104 unit tests, isolated production build and full 73/73 Edge regression passed. Direct browser checks confirmed red Delete/Remove including hover, cyan Save and all four selected Viewer tabs.
- Same local Edge profiling setup: row selection 560–697 ms before vs. 44–61 ms after; New Lease Contract 597–1,479 ms vs. 89–156 ms. Four selections/two opens per version, observational demo timings. Full CPU profiles, timing JSON and screenshots are retained with the backups; no directory requests were issued by these interactions.

## 2026-12-16 - White checkbox marks

- Standardized workspace checkboxes with a white tick on cyan #03a9f4, a white mixed-state dash, visible keyboard focus, faded disabled states and a native Windows forced-colors fallback. Preserved native checkbox/label/keyboard behavior. No API, data or database changes.
- Backed up the three affected files under artifacts/checkbox-white-1797407220610 before editing (3/3 hashes verified). Lint, typecheck, 103 unit tests, isolated production build and 7 existing Admin/browser regressions passed. Edge visual checks confirmed the 15px white-tick control, keyboard toggling, unchecked/mixed states and native Windows forced-colors fallback; screenshot and check results are saved in that backup directory.

## 2026-12-16 - Admin scopes, expiry email mock and shared cyan controls

- Split Role and User modules; added Dashboard/Imports matrix entries, eleven report scopes, three dataset scopes, structured user locations, narrower user overrides and an effective-access mock preview. Preserve legacy configs and last enabled administrator.
- Added Admin config/command/access/email-preview/email-test HTTP mocks, expected config/workspace checks and local config+audit persistence. Added schedule/recipient/template designer with sandboxed preview and explicit simulated tests; no real mail or jobs run.
- Standardized cyan #03a9f4 commands and shared 36/32/28px control sizes across all pages while preserving business/status colors and Editor tool tile layout.
- Updated guides, JSON examples, API contracts and migration 007; baseline SQL/Markdown DDL are synchronized. Original files backed up under artifacts/admin-system-refresh-1797400428197.
- Plan links in expiry previews resolve current visible Merge/Split descendants while retaining signing codes. Corrected Full Detail button assertions and allowed observed asynchronous Tenant/image loads 15 seconds without weakening persistence checks.
- Verification: lint/typecheck, 103 unit tests and isolated production build passed. Full Edge regression passed 72/73; the remaining logo reload assertion hit its former 5-second wait, then passed after the targeted wait adjustment (1/1). All 73 scenarios are verified across those runs. Backups verified 227/227, supplied references unchanged, SQL/Markdown DDL matched and 285 local documentation links passed. Final evidence is recorded in ADMIN_IMPLEMENTATION.md.

## 2026-12-16 - Bottom-aligned detail card actions

- Moved Contract/PDF and Full Lease History links into shared card action footers. Buttons fill the card width and align at the bottom, preserving card padding and a 14px content gap on responsive layouts.
- Updated the Tenant guide and backed up the four changed files before editing. API, data and database contracts are unchanged. Passed lint, typecheck, all 93 unit tests, isolated production build and both selected desktop/mobile lease workflows. Direct Edge layout checks passed for Tenant and Viewer detail at 1440px and 390px: buttons align on desktop with 16px card insets and a 14px minimum content gap. The long PDF workflow exceeded its initial 30-second test budget while the visual check ran concurrently, then passed with --timeout=60000. Backup: artifacts/detail-card-actions-1797395809540 (4/4 hashes verified).

## 2026-12-16 - Tenant contracts, renewal and PDF workflows

- Refreshed the Tenant directory with 20-row pages, scoped filters/KPIs, contract identifiers in rows and full filtered export. Added grouped create/edit and a separate renewal form with contact/profile, financial terms, deposit, alert preferences, reason and PDF attachments.
- Added full detail, Contract & PDF, full-page multi-page PDF viewer and full history/timeline/ledger/export routes. Actual files persist in IndexedDB with retained replacement versions; absent originals use clearly unsigned four-page DEMO previews.
- Added lease mock command/directory/history/PDF APIs, expected-record/workspace conflict checks and a local write journal. Renewal creates a successor and retains original contracts, signing IDs/shapes, documents and accounting references. Shared Bangkok effective-date rules keep future renewals out of current Viewer/Report/Dashboard metrics.
- Added API/model/storage guides, sample JSON and migration 006, synchronized full SQL/Markdown DDL and updated related guides. No database or real backend connected; no dependencies added. Original files backed up in artifacts/tenants-workflow-1797390698006 (204/204 hashes verified).
- Verification: lint, typecheck and 93 unit tests passed; isolated production build passed. Full Edge browser regression passed 69/69, including storage rollback and concurrent-change protection. SQL/Markdown DDL matched and documentation links passed. See TENANTS_IMPLEMENTATION.md for the complete inventory and limits.

## 2026-12-16 - Viewer sidebar matches Editor

- Increased the Viewer left column to the Editor width using a shared responsive CSS token (250px desktop, 205px compact desktop, 170px tablet). Editor dimensions stay the same; existing Viewer mobile panes remain available.
- Matched the main left scrollbar to the Editor native thin scrollbar. Updated the feature guide and backed up all five modified files. No API/data/database changes. Verified lint, typecheck, all 83 unit tests, isolated production build and both desktop/mobile Viewer gesture/viewport tests. Backup: artifacts/viewer-sidebar-1797386653603 (5/5 copies verified).

## 2026-12-16 - Subtle report menu scrollbar

- Made the Reports sidebar scrollbar transparent at rest and softly visible on hover or keyboard focus. Uses a slim rounded thumb, transparent track and stable gutter; touch/high-contrast modes retain a visible accessible indicator.
- Updated the Reports guide and backed up the three modified files before editing. API/data/database behavior is unchanged. Verified lint, typecheck, all 83 unit tests, isolated production build and the existing report catalog/browser navigation/mobile test. Backup: artifacts/menu-scrollbar-1797363558031 (3/3 copies verified).

## 2026-12-16 - Reports catalog and explicit financial terms

- Rebuilt Reports with the supplied sidebar, cards, charts and report tables; 11 selectable reports, responsive navigation, scope/time filters, URL/back/anchor compatibility, genuine Excel/CSV exports and browser print/PDF layout. Executive Excel includes seven source sheets. Existing reports API remains available.
- Added analytics and XLSX export mocks. Contract terms now include optional PTAX/TSC, revenue share and explicit concession rule, shared by Tenant editing, Import, Reports, Dashboard coverage and Viewer details. Missing inputs stay unknown; recorded history is not restated by current terms.
- Added utility and data-quality reports, actual local audit filtering/events, known signing-rate comparisons and protected original/current Space ID relationships. Corrected per-floor occupancy area to exclude non-rentable space consistently.
- Updated mock fixtures/seed SQL, full MD/SQL schema with proposed migration 005, requirement matrix and source/field/API/database guides. Existing frozen archives remain unchanged; seed generation preserves the legacy source. No package installs, DB execution, deployment or Git push.
- Backup verified 186/186 files. Lint/typecheck, all 83 unit tests, isolated production build and all 64 Edge browser/API tests passed. Report views/mobile and print output reviewed; new links and MD/SQL consistency checked. [Guide](REPORTS.md) · [File inventory and verification](REPORTS_IMPLEMENTATION.md).

## 2026-12-16 - Validated Data Import

- Added Data Import and three-sheet Excel sample pages matching the supplied cyan workspace reference. Actual XLSX/CSV upload, worksheet selection, typed preview, field rules, errors/warnings and explicit confirmation are implemented. Added server-only ExcelJS dependency.
- Added schema/template/parse/preview/commit mock endpoints and a persistent operational ledger. Explicit insert/update/skip choices, stale-state checks, batch idempotency, journal rollback, per-row before/after receipts and Audit Log linking protect existing data.
- Imported leases preserve signing geometry/IDs and update current descendant status. Shared Reports/Dashboard revenue uses confirmed source/month replacements over frozen DEMO billing; current rent forecast and historical vacancy remain independent. Viewer and Full Detail show imported revenue/meter history without inventing utility routes; original source IDs survive Merge/Split. Concurrent logo edits are preserved at confirmation.
- Added JSON examples, reproducible fixture generation, complete field/API/DB documentation and proposed migration 004 with import batches/rows, reported paid/sales/provenance and meter reading history. No real backend/DB was connected or SQL executed.
- Backed up 166 original files with verified hashes. Lint/typecheck, all 74 unit tests, isolated production build and complete 60-test Edge regression suite passed; final targeted import coverage is 5 passing browser/API tests. Desktop/mobile reviewed; new links and SQL/Markdown consistency checked. [Workflow](DATA_IMPORT.md) · [File inventory and verification](DATA_IMPORT_IMPLEMENTATION.md).

## 2026-12-16 - Executive Dashboard

- Added /dashboard and shared Dashboard navigation with the supplied filter/KPI/forecast/chart/vacancy/expiry layout, responsive cards and existing cyan chrome. Original Editor route remains unchanged.
- Added GET/POST commercial/dashboard mocks and shared adapter support. Current indicators reuse Reports geometry/lease/lineage projections and effective publications. Unknown opening status is explicit; forecasts use available fixed-rent data. Frozen scope/year history discloses missing months and partial coverage.
- Added reproducible dashboard-example.json generation, API/feature documentation and explicit database mapping (derived fields only; no DDL migration or DB execution). [Dashboard](DASHBOARD.md).
- Backup: artifacts/dashboard-2026-12-16-1797354499043 with verified checksum manifest. Lint, TypeScript, all 64 unit tests, isolated production build and all 56 Edge integration/E2E tests passed. Reviewed Desktop/Mobile screenshots; verified actual tenant additions and effective publications update Dashboard, while later drafts/frozen historical bills remain independent. Documentation links and MD/SQL DDL match verified; no packages installed or DB executed.


## 2026-12-15 - Functional Plan history and validation

- Reworked history into readable numbered snapshots/comparisons, required-input guidance, timestamped mock-API validation and inline error/recovery states. Corrupt or foreign-scope browser history no longer crashes the Editor and can be exported unchanged.
- Restore commits the reconciled draft and new snapshot together, updates the visible draft only after success, retains contracts/publications, and allows retry after a failed command. History writes pause edits/navigation; previews/form state reset by location. Reused the HTTP-compatible getRandomValues ID helper.
- Removed the duplicate sidebar Save draft button. Header/Properties Save and Autosave remain; Save does not create a history snapshot. [Workflow](EDITOR_WORKFLOW.md), [API mapping](api/editor-workflow.md), [DB mapping](database/editor-data-model.md). Existing schemas/tables are reused.
- Backup: artifacts/plan-history-2026-12-15-1797270152824 with verified checksum manifest. Lint (no warnings), TypeScript, all 59 unit tests, isolated production build and all 52 Edge integration/E2E tests passed. Coverage includes mock API validation, snapshot creation/restore without randomUUID, exact backup/history export, location reset, failed restore/retry, corrupt-history recovery, sample upgrades and existing cross-page behavior. Relative doc links checked; no database execution.


## 2026-12-15 - Viewer lower blocks in front

- Order raised Viewer blocks by the bottom edge of their fixed footprints, then right to left on a shared baseline. Lower roofs now cover upper blocks while the existing left-over-right behavior remains on the same baseline.
- Added a browser hit-test and selection regression check at the overlapping roof before/after zoom. Existing horizontal overlap coverage is retained. Geometry, persisted documents, APIs and database schema are unchanged. [Feature behavior](README_FEATURES.md).
- Pre-change backup: artifacts/viewer-stacking-2026-12-15-1797268272670 with SHA-256 manifest (verified). Lint, TypeScript, 53 unit tests, isolated production build and all 49 Edge integration/E2E tests passed. Checked the rendered overlap screenshot at artifacts/viewer-lower-front.png and relative documentation links.

## 2026-12-15 - Supplied reference plans and related mock data

- Copied seven supplied PNG drawings unchanged; traced demo overlays for Floor 2/3/4 and Pier 3/4/5. Floor 3 has two separate reference panels. Original Floor 1 and Bus Gate remain unchanged. Full pack now contains 187 spaces and 45 contracts.
- Fresh Floor 2 now uses its supplied reference; explicit sample=blank and saved custom blank drafts remain supported. Existing browser drafts, publications, signing snapshots and old v2 historical baselines are preserved.
- Added drawing provenance/area DTOs, shared reference fixture generation, allocated mock billed revenue/history, portable bundled-image exports, and clearing printed identity on new Merge/Split/duplicate shapes.
- Updated API/JSON/data docs and prepared additive migration 003 plus matching baseline DDL and insert-only seed. SQL not executed. [Reference details](REFERENCE_PLANS.md).
- Validation: lint, TypeScript, 53/53 unit tests, isolated production build and 48/48 Edge integration/E2E tests passed. Reviewed rendered screenshots for all six reference scopes. Relative documentation links, asset hashes, fixture/SQL row counts and exact MD/SQL DDL checked. SQL not executed. [File inventory](REFERENCE_IMPLEMENTATION_REPORT.md). Backup: artifacts/reference-plans-1797265799410.


## 2026-12-14 — Measured Editor, publications and complete DEMO scopes

- Added metre-based Properties/measurement, separate geometry/rentable/contract areas, business boundaries, consistent Lock and retained retired identities. Merge sums rentable areas; new partitions allocate them proportionally without duplicating contracts or signing data.
- Added revision-conflict checks, persistent snapshots/restore/effective immutable publications, replacement previews/backups and shared workspace refresh. Editor/Viewer navigation retains location.
- Added eight documented plan scopes (Terminal 2 Floors 1–4, Pier 3–5, Bus Gate), 55 full-pack spaces, 45 lease records and 12 completed-month snapshots per scope. Floor 2 remains blank unless opted into its sample. Custom plans do not acquire unrelated sample leases; Merge lineage retains original sample contracts.
- Extended mock catalog/command APIs, shared URL adapter, multi-space projections and area/unit occupancy. Revenue charts aggregate scoped frozen billed snapshots; the older independent chart is preserved separately as legacyTrend. No approved target/fiscal policy is invented.
- Prepared additive PostgreSQL migration/seed and data dictionary. Updated API/schema/workflow/coverage/acceptance documentation. SQL not executed against PostgreSQL.
- Validation: lint and TypeScript passed; 47/47 unit tests (7 suites), isolated Next.js production build and 45/45 Edge integration/E2E tests passed. Markdown relative links, exact MD/SQL DDL and migration copy verified. Physical devices, other browsers, PostgreSQL and real backend not validated.
- Default .next initially hit sandbox permissions and was observed changing during server tests; isolated .next-editor-verify avoids interference with an existing dev server. Verification runner closes its own server. No deployment/push/runtime dependency installation or browser-data reset.
- Source backup: artifacts/editor-upgrade-2026-12-14T12-13-20-877Z with checksum manifest. See [implementation report](EDITOR_IMPLEMENTATION_REPORT.md) for files, findings and remaining production work.


Dates use Asia/Bangkok time. Add an entry for each project change, with links to the affected documentation and the checks performed.

## 2026-12-14 · Reverted the latest commercial workspace expansion

- Restored 60 pre-existing files and moved 44 added files out of the active project using the pre-change/recovery backup. Restored prior source, tests, configuration, package manifests, API documentation and database DDL.
- Preserved the reverted implementation in a ZIP recovery archive. Browser and server runtime data were not cleared. [Rollback details](ROLLBACK.md)
- Verification passed: lint, typecheck, production build, 25 original unit tests and 40 original Edge E2E tests. All 104 archived files have verified checksums; documentation links and original SQL/Markdown DDL match. [Rollback details](ROLLBACK.md)

## 2026-12-12 · Admin sidebar width

- Widened Configuration Modules to 250 px in the two-column layout to match the Floor Plan Editor's desktop sidebar. [Administration](ADMIN.md)
- Passed lint, type checking, production build, and 25 unit tests. Verified the 250 px sidebar in Edge at 1280 px and 960 px, with the mobile sidebar above the content at 390 px.

## 2026-12-12 · Administration and master data

- Added the role matrix, demo account access controls, editable zone colors, expiry rules, and the terminal/building/floor registry. Connected master data to the Editor, Viewer and commercial pages. [Administration](ADMIN.md)
- Added the browser-local audit trail for saved administration, plan and tenant changes and documented the production data model. [PostgreSQL schema](database/postgresql-schema.md)
- Passed lint, type checking, production build, 25 unit tests, and 40 Playwright tests. Verified demo role assignment and user access, zone deletion protection and Editor colors, alert and registry integration with the Viewer, and audit entries. Checked the Admin layout in Edge on desktop and mobile and verified that the SQL and Markdown DDL match.

## 2026-12-12 · Tenant directory floor filter

- Added a Floor selector beside Terminal. The directory uses the loaded plans to determine the floor options and scopes the KPI cards, lease list, CSV, and new lease choices to the selected location. [Features](README_FEATURES.md)
- Passed lint, type checking, production build, 25 unit tests, and 8 commercial browser tests. Verified the Floor 2 table, KPI count, CSV export, and reset when changing terminals.

## 2026-12-12 · Tenant directory spacing and filters

- Separated search from the expiry and zoning controls, moved the contract status filter to the Status column, and increased spacing and type size across the KPIs, tenant rows and selected lease panel. [Features](README_FEATURES.md)
- Passed lint, type checking, production build, 25 unit tests, and 8 commercial browser tests. Checked search, zoning and status filtering, and measured the layout at 990 px and 390 px in Edge.

## 2026-12-12 · Tenant directory layout and demo storefronts

- Updated the tenant directory KPIs, expiry filters, and side panel using the supplied reference. Added links to the selected space detail and map, and kept local lease and logo editing. [Features](README_FEATURES.md)
- Exposed mock storefront URLs with credits and lease-specific sample billing and compliance data. Added corresponding PostgreSQL documentation and DDL. [Mock API](api/commercial-workspace.md) · [Database](database/postgresql-schema.md)
- Passed lint, type checking, production build, 25 unit tests, and 8 commercial browser tests. Verified storefront loading, selection on the floor plan, and desktop and mobile layouts in Edge. Checked that the Markdown DDL matches the SQL file.

## 2026-12-12 · Report toolbar sizing

- Aligned the Report & Analytics header, page bar, export and table controls with the shared workspace styles. Moved report section links just below the page bar so the report actions can fit alongside the period selector. [Features](README_FEATURES.md)
- Passed lint, type checking, 25 unit tests, production build, and 7 commercial browser tests. Compared the report and tenant toolbars in Edge at 390, 871, and 1440 pixels.

## 2026-12-12 · Report dashboard and header color

- Set the shared sticky header to solid `#03a9f4`. Updated the report layout, revenue chart, zoning comparison, occupancy table, expiry panels and detail table to follow the supplied dashboard reference. [Features](README_FEATURES.md)
- Added monthly billing samples and a target, nonoverlapping expiry bands, and optional lease minimum guarantee rates. Reflected the rate in mock payloads, the report detail and CSV, and the [PostgreSQL schema](database/postgresql-schema.md). [Mock API](api/commercial-workspace.md)
- Passed lint, type checking, 25 unit tests, and production build. All 36 browser regression tests passed, and all 7 commercial cases passed again on the final compact layout. Checked the solid header and dashboard in Edge at 390, 871, and 1440 pixels. Verified that the documented DDL and SQL file match.

## 2026-12-12 · Commercial workspace refresh

- Refreshed Tenants and Reports using the supplied HTML as visual references. Added shared cyan styling and sticky header and navigation on all pages.
- Added commercial mock routes for directory, analytics, and validated tenant changes. Browser-local data remains the source for demo changes. Documented the endpoint contracts and PostgreSQL projections. [Commercial API](api/commercial-workspace.md)
- Verified lint and type checking through the production build, 25 unit tests, and all 36 Playwright cases. Reviewed desktop previews and confirmed the header and menu remain visible on mobile while scrolling Tenants and Reports. The Markdown DDL matches the SQL file.

## 2026-12-12 · Documentation baseline

- Added a repository rule requiring affected documentation and this log to be updated with every change.
- Reviewed application routes, Editor and Viewer workflows, browser persistence, dependency and test configuration, mock contracts, fixtures, and the proposed PostgreSQL model.
- Updated the documentation to distinguish current demo behavior from production design. Added a documentation index and a development guide. [Documentation index](README.md)
- Verified repository links, JSON request examples, and equality of the Markdown DDL and executable SQL. Lint, typecheck, production build, and all 25 unit tests passed. PostgreSQL execution and a new browser-suite run were outside this documentation refresh.

## Existing functionality at the baseline

- The Editor and Viewer support independent drafts by building and floor, including Terminal 2 Floor 1 seed data and an empty Floor 2. Space codes are unique across the browser workspace.
- Merge / Split retains source and result footprints. The report and history views show signing codes and current descendants, and the mock API exposes restoration and new-split scenarios. [Feature inventory](README_FEATURES.md) · [Mock API inventory](api/README.md)
- The preceding implementation run recorded 25 unit tests and 34 Playwright tests passing. The PostgreSQL DDL is a proposed baseline awaiting validation on a database instance.
