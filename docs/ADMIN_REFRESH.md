# Admin access, expiry email and shared controls

Updated 16 December 2026. This extends the existing local DEMO; no authentication, SMTP provider, background scheduler or production database is connected. The reference screenshots guide layout. Counts come from the actual catalog: **7 modules, 11 reports and 3 import datasets**, rather than copying the screenshot's older eight-report count.

## Admin modules

- **Role Groups & Permissions**: independent screen with role creation/rename and View, Create/Edit, Approve/Publish, Delete/Export matrix. Includes Executive Dashboard and Data Import. Report and dataset submenus use the shared report catalog/dataset IDs. View must be enabled for effective module actions.
- **Users & Access Scope**: separate user list, role assignment, all-terminal/terminal/building/floor scopes, optional narrower report/import lists, effective-access preview, edit and enable/disable. Invite creates a local demo profile; it sends no invitation. Unknown last activity is not fabricated. At least one enabled user with Admin View/Edit must remain.
- **Zone Category Colors** and **Terminals & Buildings** retain their existing workflows and data-use protections, including retained space history. New structured user scope references also prevent deleting referenced locations. Zone categories retain their business colors rather than being replaced with brand cyan.
- **Alerts & Email Notify** retains editable alert thresholds/colors/channels and adds recipients, role recipient groups, schedule, selected rules and a template designer with live preview/test.
- **System Audit Log** retains saved changes and mock email test events. It does not claim verified production actors/IPs or guaranteed retention.

Commercial preferences remain available below Role/User panels. Existing `?module=users` opens Users; `?module=roles`, `alerts`, `zones`, `registry`, `audit` select their respective panels.

## Scope behavior and compatibility

`permissions` has keys `dashboard,editor,viewer,tenants,reports,imports,admin`. Existing five-key roles are upgraded in memory without replacing saved names/users/old module permissions: Dashboard inherits the previous Reports View flag; Imports starts denied except the known fully privileged legacy Admin role. New seeded role defaults are defined explicitly in `adminMaster.ts`. Old data is written only on an explicit save.

Absent role `reportIds`/`importDatasets` means the catalog allowed by that module; an explicit empty array means none. Absent user arrays inherit the role; explicit user arrays intersect it and **cannot grant additional access**. Disabled users have no effective grants or location rows. `accessScope` is structured; old free-text `scope` is preserved, with unknown custom text shown for review and no implied all-location grant.

`POST /api/mock/admin/access` and the preview use the same resolver. Admin reads its local settings through `useAdminMaster` and does not load an unrelated Floor 1 geometry document. This is a configuration model and effective-access preview; existing pages still run as the local **Demo Admin**. Production must authenticate users, filter navigation and data, and enforce these rules on every service read/write/export/import endpoint. Hiding a client menu alone is not authorization.

Admin changes go through a stateless mock HTTP command before local persistence. The client compares the expected config and workspace under the shared Editor/Import lock; the existing config+audit journal rolls back a failed audit write. A source change in another tab rejects a stale save. Role/User/Email drafts also check the records captured when editing. Normal browser write protection is not a replacement for a real DB transaction/revision check.

## Email configuration and preview

Settings include:

- Explicit To/CC email lists and enabled users in selected role groups. Duplicate addresses are deduplicated for preview deliveries.
- Daily, weekdays, weekly (weekday 0=Sunday) or monthly (day 1–28), HH:mm time, fixed `Asia/Bangkok`. The API computes the next configured run; **no timer or job runs in the browser**.
- Selected enabled alert IDs. The first matching enabled threshold supplies an exclusive tier; deselecting that tier does not promote a contract into a later tier. Ended/Scheduled renewals are excluded. If a lease has explicit alert-day preferences, its applicable threshold must match those preferences.
- Sender display name, Reply-to, Normal/High importance, English/Thai column headers, HTML/Text/HTML+PDF intent, subject/opening message and selected columns.
- Supported variables: `{{tier_label}}`, `{{count}}`, `{{days}}`, `{{terminal_name}}`, `{{space_id}}`, `{{tenant_name}}`. Subject expansion is capped at 240 characters. The opening message uses the language/content entered by the operator; selecting Thai does not auto-translate custom prose.
- Columns: signing Space ID, tenant/shop, contract number, expiry date, estimated fixed monthly rent and relative Floor Plan link. Recorded billing is not inferred from the current rent estimate.

Preview HTML escapes tenant/template data and runs in a sandboxed iframe. Links use relative demo paths and resolve the first visible current descendant after Merge/Split, while displayed signing codes remain unchanged. If none exists, the link opens the floor without a selected block. A real worker should prefix an approved application origin. An administrator can inspect the full digest or an individual recipient's view. Role recipients see only leases in their structured location scope. Explicit To/CC are deliberately configured workspace recipients and see the selected workspace digest.

**Send Test Email (Demo)** renders a simulated result (`sent:false`) and appends a real local audit event; it does not contact any mail service. HTML+PDF records attachment intent and labels the worker/PDF step as simulated; no real attachment or delivery job is created. Enabling the demo schedule requires recipients and an enabled selected tier, but still does not start delivery. SMTP/OAuth secrets must never be entered into this frontend.

CC accepts comma/semicolon/newline-separated addresses. Editing a threshold preserves custom legacy channel labels. Removing a rule also removes its email binding; if no selected enabled tier remains, the local schedule is turned off. Subject expansion strips CR/LF from substituted values before applying its length limit. Generated Plan links remain relative and noninteractive in the sandboxed preview; a real mail adapter uses an approved public application origin.

The template reads current browser leases/plans through the same workspace model. Tenant changes and renewal effective dates change preview rows on refresh; thresholds also remain shared with Floor Plan Viewer. Dashboard/Reports/Import retain their own documented risk/finance calculations and do not rewrite past accounting records when email settings change.

## Shared button system

All pages import `system-controls.css` last and share `--workspace-action:#03a9f4` with the brand bar. Primary commands use cyan with white text; secondary commands use a light surface/cyan outline. Hover is a slightly deeper cyan. Editor Save/Publish and selected tools use the same accent. Business zone colors and critical/warning/success states remain meaningful.

| Control | Height | Purpose |
| --- | --- | --- |
| Primary command | 36px | Save, confirm, create, publish, primary page actions |
| Secondary command | 36px | Export/back/auxiliary page commands; same height as primary commands |
| Compact control | 28px | Icons, pagination, table actions, role/format tabs, PDF zoom/page controls |
| Paired dialog/card footer commands | 36px | Primary/secondary side by side on a shared baseline |

All use 6px corner radii; standard labels are 12px, compact labels 11px. Editor drawing/facility tiles and main navigation keep their dedicated layout dimensions because they include captions/navigation states. The stylesheet avoids button-by-button color values and preserves focus indicators, disabled states and responsive wrapping.

Primary and secondary commands share `--control-command-height:36px`, 10px horizontal padding, border-box sizing and 16px icons. Viewer/Tenant card actions and Editor Properties Save/Duplicate/Delete use this same height. Tenant footer actions are no longer compact. Text-bearing Editor header commands also use 36px; icon-only controls, dense table actions, pagination and role/PDF navigation remain 28px. Width follows the label or the containing grid; equal height does not force every label into the same width. Tenant Remove has a visible red outline and pale red surface in normal and hover states.

Checkboxes across the workspace use a consistent 15px control with a white tick on cyan `#03a9f4`, including the Role permission matrix and report/import scopes. Unchecked controls stay white with a muted border; disabled controls are faded. Keyboard/native input behavior remains intact, mixed state uses a white dash, and Windows forced-colors mode uses the native system checkbox for contrast.

Destructive Editor Delete and Tenant Remove controls retain red text even when sharing secondary button classes. Viewer Detail/Revenue/Utility/History tabs use cyan `#03a9f4` with white text when selected, including keyboard selection. Shop/facility Properties Save uses the same cyan primary style as header Save.

Editor Publish demo has its own turquoise `#2dd4d4` accent with dark text/icons; Save stays cyan. Viewer All contracts uses the shared cyan `#03a9f4` with white text when selected, and the standard pale cyan surface/outline when another expiry filter is selected. Hover shades preserve each accent. These color changes retain existing dimensions, counts, filter behavior and publish commands; API/data/database contracts are unchanged.

See [mock API](api/admin.md), [DB mapping/migration](database/admin-data-model.md), [implementation/verification](ADMIN_IMPLEMENTATION.md). Existing `dmk-admin-v1` and `dmk-audit-v1` keys are preserved; no SQL is executed by this workflow.
