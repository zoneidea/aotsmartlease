# Feature inventory

## Thai / English interface

The shared header provides **TH / EN** on every page. English is the default; the browser remembers the selection and synchronizes other tabs. Only website UI changes: labels, controls, accessible names, known feedback and report categories, including nested lease/PDF/history and Editor workflows. Switching preserves form/filter/plan state. Displayed and stored business data remain original, including names, Building/Floor/Zone, status values, dates, numbers, currency, PDFs and workbook cells. This adds only a browser-local preference, without API/DB fields. See [coverage, boundaries and maintenance](LANGUAGE.md).

## Shared header and Viewer filters

The brand bar on every page shows the DMK identity, DEMO DATA and user information, without the Terminal 2/location pill or view badge. Building/Floor selectors and location context remain in each page's workspace.

In Floor Plan Viewer, **Hide filters / Show filters** collapses or restores the left sidebar on desktop/tablet widths above 760px. The map takes the released space, and search/status/Zone/expiry selections remain active while hidden. The toggle supports keyboard activation and exposes its expanded state. At 760px and below, the existing **Filters / Map / Details** panels remain available, including after resizing a collapsed desktop window. Collapse state lasts only for the mounted Viewer; no API or database fields are added.

## Floor Plan Editor

| Area | Current behavior |
| --- | --- |
| Floors | Terminal 2 Floor 1 retains its reference and 14 spaces. Floor 2/3/4 and Pier 3/4/5 use supplied reference images and traced demo blocks; Bus Gate retains its schematic. See DEMO_DATASET.md for unverified area-level assumptions. |
| Drawing | Draw rectangles, rounded rectangles, polygons, and Bézier curves. Edit points and handles. Adjust geometry, styling, zoning, status, visibility, lock, and layer order in the property panel. |
| Map controls | Find and locate a space, fit the plan, zoom at the pointer, pan, and hide space overlays. Grid and snap are separate settings. The Editor toolbar exposes 2D editing. |
| Background and scale | Upload PNG, JPEG, WEBP, or PDF up to 20 MB, or draw a custom outline. PDF import renders page 1. Set the width and length in metres. A single dimension keeps the current ratio. The default scale is 1:100 and zoom leaves the plan's grid spacing unchanged. |
| Facilities | Place amenity markers or trace a restroom boundary. Adjust labels, position, rotation, dimensions, and details. |
| Space IDs | Spaces use globally unique codes within the browser workspace. Compare codes without case or surrounding whitespace. Historical Merge / Split codes remain reserved. The editor allows touching edges and checks for footprint collisions. |
| Draft and exchange | Save/autosave drafts locally with revision conflicts (the duplicate sidebar Save draft shortcut is removed); create persistent versions, compare/Restore and effective immutable publications; preview/back up before JSON replacement. Reset is blocked for versioned, retired or Merge/Split-tracked floors. |

The Editor can work with its seed or a blank floor without an uploaded image. The Viewer displays the latest effective publication. Unversioned locations retain the legacy draft fallback, with DEMO DATA labeling but without the legacy-preview banner in Viewer and its Full Space Detail. Future-only publications remain unavailable until effective and retain their warning. Removing the banner does not publish or alter data.

Viewer spaces render wall bands followed by roofs at each display-height plane. This preserves left-over-right and lower-over-upper stacking simultaneously around concave L-shaped notches; higher neighboring roofs/walls use local height cuts. Unrelated distant heights do not multiply wall fragments. Visible roof, wall and base clicks select the same space, and wall hover highlights its roof. Accessible buttons remain on roofs. Editor layers, footprint geometry and Space IDs are unchanged.

Viewer blocks have shallow roofs with exact, opaque Zone master fills. Unselected roofs at rest have thin white seams; hover/keyboard focus shows the Zone border as a 2px outline. Selected roofs retain a 2.4px cyan #03a9f4 outline after pointer/focus exit, with precedence over Zone hover colors. An upright cyan/white pin follows selection at a fixed screen size during zoom. Admin Zone changes update fill and unselected hover-border colors; legacy zones use saved colors. Saved heights/footprints and Editor behavior are preserved. [Presentation details and backup/rollback](VIEWER_BLOCK_PRESENTATION.md).

Viewer labels fit inside actual room shapes, including concave L/U rooms such as Floor 2 LAD-201-01. Placement avoids the existing expiry badge and uses a roof clip to keep text out of notches/neighbors. Label visibility and clicking the roof still work; no saved shape, area, contract or API/DB data changes.

Default shop and Facility roof heights are uniform within each plan, independent of footprint size. Editor **Viewer elevation** provides shared 0–300% number/slider controls, default 100% and Flat. Shops retain the existing geometry.extrusionHeight field (22 = 100%); no new DTO/SQL column is introduced. Locks, undo/redo, Save and effective publications apply; height changes do not change commercial area/revenue.

Current 100% renders at half the preceding standard depth (canvas.width/300). Generated examples across all eight scopes, exported workspace and SQL demo seed now start at 100%, including every traced reference room; existing saved browser records are retained.

## Facility shapes

Facilities support **Create from plan image** (local crop/threshold/contour preview with point corrections) and **Facility shape templates** (Long oval, T, L, U, Rounded), including no-background operation. Published silhouettes render as subdued vectors with adjustable raised roofs in Viewer, excluded from rentable-space metrics. [Workflow and rollback](FACILITY_SHAPES.md).

## Merge / Split

- Merge visible, unlocked spaces with shared edges into one continuous footprint. Gaps, point-only contact, overlaps, and holes are rejected. Existing inputs and their geometry are retained in history. The result receives a new Space ID.
- Choose a split preset or restore the exact source footprints from the preceding merge. Restoration returns the original IDs. A different split receives new IDs for every piece.
- Every change records the operator, reason, UTC timestamp, and before/after snapshots. The Editor uses the demo identity **Demo Admin**. Undo retains the event in history and marks it reverted.
- Contract records retain their signing Space ID. The Viewer and reports can resolve old IDs to current descendants. The Tenant directory protects contracts linked to Merge / Split history from removal. [API and examples](api/space-operations.md)

## Floor Plan Viewer and commercial pages

| Page | Current behavior |
| --- | --- |
| Floor Plan Viewer | Select building, floor, and space. Filter by status, zoning, contract expiry, or search text, including historical Space IDs. Pan and zoom on desktop or use touch gestures on mobile. Raised blocks are rendered in SVG for read-only map inspection. |
| Full Space Detail | View space facts, sample photos and revenue, utility diagrams, marked floor facilities, space history, and lease history. The URL can retain the building and floor and open a historical space. |
| Contracts | Issue demo contracts with Pending status for eligible spaces. View and print the local contract record, including via the browser's Save as PDF option. |
| Tenant Directory | Terminal selector, lease KPIs, searchable table with expiry bands and zoning/status filters, and a selected lease panel with a demo storefront photo, lease summary, and sample compliance and billing data. The panel links to the full space detail and opens visible spaces on the plan. The workspace supports add, edit, remove and CSV export. Shop logos are resized to at most 256 px per side and stored with the tenant record. |
| Report & Analytics | Four KPI cards, scoped frozen DEMO billed snapshots (no approved target), estimated rent share by zoning, a floor occupancy table, and three distinct expiry bands. The detail table starts on Terminal 2 Floor 1 and supports floor, type and text filters, sorting, and Excel-compatible CSV export. It shows the minimum guarantee per m² when a lease has a recorded value. Contract History searches saved floors by signing or current code and supports a separate CSV export. A print action supports browser PDF output. |
| Admin | Users and role permissions, user access toggles, zone colors, expiry alert rules, the terminal/building/floor registry, and the system audit log. Workspace preferences remain available under Commercial settings. [Administration](ADMIN.md) |

The demo has browser-local persistence and mock HTTP endpoints. Shared workspaces, production authentication, billing, and live navigation are outside the current runtime. [Current and target architecture](architecture/mock-to-production.md)

The solid `#03a9f4` header and white navigation remain visible during vertical page scroll. All pages share the palette defined in `src/app/workspace-theme.css`. On narrow screens the navigation wraps, dashboard panels stack, and data tables scroll horizontally within their cards.

Report & Analytics uses the shared page bar and standard button sizes for export and table controls. Links to the report sections sit directly below the page bar.

The Tenant Directory has Terminal and Floor selectors above the KPIs. Floor options come from the selected terminal's loaded plans. Changing the terminal returns the floor filter to All Floors. Both selectors scope the KPI and expiry counts, table and selected lease, directory CSV, and available spaces in the new lease form. Search, expiry, zoning, and status filters can be combined with the location selection. On narrow screens the filter controls wrap and the lease panel appears below the table.

## 14 December 2026 Editor upgrade

The Editor now has metre Properties, measured geometry area versus rentable/contract area, independent business boundaries, Measure, consistent Lock checks, retired code reservations, persistent version snapshots, Restore and effective immutable publications. Viewer/current report geometry follows publications; an unversioned location uses a legacy draft fallback (retained in source metadata; Viewer no longer shows its banner). The catalog covers Terminal 2 four levels and Pier/Bus Gate area scopes; Floor 2 now defaults to its reference; saved blank drafts remain supported. See [current workflow](EDITOR_WORKFLOW.md), [dataset coverage](DEMO_DATASET.md) and [acceptance/limits](EDITOR_ACCEPTANCE.md). These statements supersede the earlier inventory where different.

## Supplied drawing references (current)

See [reference plan mapping](REFERENCE_PLANS.md) for the 187-space fixture, default Floor 2 reference, original Floor 1/Bus Gate preservation, uncalibrated display coordinates and safe updates to existing drafts. Optional blocks[].drawingCode, drawingAreaSqm and sourceDrawingId are validated, exported and retained in signing/history snapshots. New Merge/Split results and duplicates clear copied drawing identity; exact restoration restores it.

Plan history now provides required-input guidance, readable comparisons, inline errors, timestamped API validation, raw history export/recovery and a restore that commits its draft and snapshot together. Plan-changing controls pause during writes; history/preview state is scoped to the selected Building/Floor. [Workflow](EDITOR_WORKFLOW.md).

## Executive Dashboard

/dashboard follows the supplied executive layout with filters, occupancy/revenue/rate/expiry KPIs, opening-status forecasts, revenue/zone charts, vacancy history and contract alerts. Shared report data and publication/lineage rules keep current indicators consistent with other pages. Historical panels stay frozen and disclose missing records/filter scope. [Behavior](DASHBOARD.md), [API](api/dashboard.md), [DB sources](database/dashboard-data-model.md).


## Data Import (2026-12-16)

`/data-import` supports tenants/contracts, monthly revenue and utility readings with real XLSX/CSV parsing, automatic pre-import validation, explicit update/skip/warning decisions, local atomic write rollback and persistent batch/audit history. `/data-import/sample` previews and downloads three-sheet Excel templates. Related contracts, current metrics, imported revenue and utility tabs refresh through shared workspace projections. [Full workflow, limits and production boundary](DATA_IMPORT.md).


## Report catalog (2026-12-16)

Reports now use a searchable/collapsible desktop menu and mobile selector with 11 report types: overview, recorded revenue/current forecast, zoning/tenant, concession comparison, occupancy, vacancy trend/list, expiry, contract lineage, actual local audit, utility readings and data quality. Filters/deep links and active-report Excel/CSV/print exports are implemented. Financial terms edit through Tenants or Import and update Reports, Dashboard coverage and Viewer contract facts. [Coverage matrix and limits](REPORTS.md).


## Viewer / Editor sidebar alignment

Viewer filters and Editor controls share --workspace-sidebar-width: 250px on desktop, 205px at <=1100px, and 170px at <=800px. The Viewer retains its existing single-pane mobile layout at <=760px. The main left scrollbar uses native scrollbar-width: thin in both pages. Changing viewport width keeps the sidebars aligned without altering plan data, map gestures or publication state. This presentation change adds no API or database fields.


## Tenants refresh (16 December 2026)

The Tenant directory now pages at **20 records**, with selection confined to the current page and full filtered CSV export. New/Edit/Renew forms include contacts, explicit financial terms, deposit, alert preferences, logo and real PDF attachment. Renewal creates a successor instead of replacing the old contract. Full detail, Contract & PDF, full-page PDF navigation/zoom/download, and Full Lease History are linked screens. Prior fixtures are read-only; missing originals show explicit unsigned demo previews. [Current guide, relationships and limits](TENANTS.md) supersedes older descriptions of the basic tenant form/print-only contract flow.


## Admin and global control refresh (16 December 2026)

Roles and Users are now separate sidebar modules. Role matrices cover Dashboard, Editor, Viewer, Tenants, Reports, Imports and Admin, with report/dataset subscopes. Users have structured location scopes, narrower overrides, effective-access preview and enable/disable. Alerts include recipient/schedule/template settings, sandboxed live HTML/Text preview and simulated test audit. All pages share cyan #03a9f4 commands and standard 36px primary / 32px secondary / 28px compact sizes; paired dialog/card footer commands align at 36px. [Current behavior and limits](ADMIN_REFRESH.md).

Facilities use rounded colored icon frames and white glyphs. Properties elevation controls use 0-300%, default 100% matching the standard shop-height rule; 0% is flat. Editor remains a 2D footprint workspace and effective publications drive Viewer. See FACILITY_SHAPES.md for behavior and the latest backup/rollback path.
