# Administration

Admin uses the sidebar to open six modules. The changes apply to the browser's demo workspace. The current [Admin refresh guide](ADMIN_REFRESH.md) supersedes the older combined Role/User descriptions below. Roles and Users are independent screens, and email recipients/schedules/templates use live mock previews.

The Configuration Modules sidebar is 250 px wide in the two-column layout, matching the Editor's wide desktop sidebar. At 730 px and below, the sidebar spans the width above the active panel.

| Module | Behavior |
| --- | --- |
| Role Groups & Permissions | Configure seven module permissions, eleven report scopes and three dataset scopes. See the refresh guide for legacy migration and effective grants. |
| Users & Access Scope | Add/edit local users, assign roles and structured locations, narrow report/import scopes, preview effective access, and enable/disable users. Roles and permission matrices are configured in the separate Role module. Authentication remains a future backend responsibility. |
| Zone Category Colors | Add categories and edit their fill and border colors. The Viewer uses the master palette. Changing a space's zone in the Editor copies both master colors into the plan. New shapes use the Retail master if available. Existing Editor colors are stored with their blocks. Saved spaces and Merge / Split history protect their referenced zone from deletion. |
| Alerts & Email Notify | Add/edit/toggle/delete shared thresholds (1–365 days) and colors. Compact rows retain existing custom channels. Configure email recipients, Bangkok schedule and templates with live preview and simulated tests; no real delivery occurs. Viewer filters use enabled rules, while Tenants and Reports retain their documented 30/60/90-day comparisons. |
| Terminals & Buildings | Add, rename, or remove terminals. Buildings can be assigned to a terminal and use a unique building code. Add or remove floors per building. Remove child records before removing their parent. Seeded and saved plans, even empty saved drafts, and lease records protect their locations. A used building keeps its plan lookup name when changing its code or terminal. Include an A–Z letter or digit in building and floor names for plan lookup. |
| System Audit Log | View real saved workspace changes newest first. Entries include the demo actor, UTC time shown in Bangkok time, operation, target, and available details. |

Commercial settings include the workspace name, default lease rate and contract review window. Restore defaults resets those preferences. The Browser Viewer, Editor, Tenants and Reports include registered locations. Historical and imported plans can still open using their saved building and floor.

## Storage and audit coverage

`dmk-admin-v1` holds the master lists and preferences. Existing preference records and legacy Admin, Editor and Viewer role assignments receive default master lists when loaded. `dmk-audit-v1` holds new changes from saved Admin settings, plan saves/publication/reset, saved Merge / Split changes, and lease creation, editing and removal. Uncommitted form edits and read operations do not create entries.

Roles, scopes, disabled status and audit events are local demo records. Production requires server-enforced permissions, transactional mutations with audit entries, and retention controls. Clearing browser data clears demo records. [Production schema and migration notes](database/postgresql-schema.md)

## Expanded location coverage

The existing Terminal 2 building includes four main levels plus compatibility labels for Pier/Bus Gate area scopes from the shared demo catalog. These are not new physical levels. See [coverage and unverified level assignments](DEMO_DATASET.md). Usage checks include current and retained space history; Demo Admin is still a local identity, not authenticated access.


Data Import links directly to `/admin?module=audit`. This opens System Audit Log and includes confirmed import batch counts/file/batch ID. Detailed row issues and before/after values are retained under Data Import → Recent Import Logs. Actor remains Demo Admin.


Reports view/export requests appear in the existing audit log under area Reports. The Reports Audit view supports date/module/action filtering. Optional IP remains unknown for browser demo events; no verified 90-day retention is claimed. Clearing a Tenant financial field is logged as a changed field, as well as assigning one.
