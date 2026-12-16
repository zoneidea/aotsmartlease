# Admin refresh implementation and verification

16 December 2026. The existing Next.js/React/TypeScript demo is retained. No dependencies were installed; no real database, authentication or mail provider is connected.

## Delivered changes

| Area | Change |
| --- | --- |
| Admin navigation | Independent Role and User modules, plus Zones, Alerts & Email Notify, Registry and Audit. Existing preferences remain available. |
| Roles | Seven module rows including Dashboard/Imports; shared eleven-report catalog and three import datasets; persisted report/dataset subscopes and legacy five-module migration. |
| Users | Role assignment, structured terminal/building/floor scopes, narrower overrides, effective-access API preview, edit/create and enable/disable; last enabled Admin guard. |
| Alerts/email | Compact rule rows with preserved custom channel values; recipients/CC/role groups, Bangkok schedules, selected tiers, sender/reply-to, language/format/priority, variables/columns, sandboxed live preview and simulated test/audit. |
| Related data | Preview derives current contract dates, phase and per-lease alert preferences. Role recipients are filtered by location. Plan links resolve visible current Merge/Split descendants while signing codes stay unchanged. Original lease/plan/accounting data is not rewritten. |
| Global controls | Cyan `#03a9f4`; 36px primary, 32px secondary and 28px compact controls, with paired modal/card footer commands aligned at 36px. Includes legacy Data Import `.button` controls and Editor Save/Publish. |
| Safety/consistency | Fresh config/workspace checks under the shared browser lock; config+audit rollback; FK-style scope/reference guards; HTML escaping, allowed variables and CR/LF removal after subject expansion. |

## Files

- Admin UI: `src/app/admin/page.tsx`, `MasterPanels.tsx`, new `AccessPanels.tsx`, `EmailPanel.tsx`, and shared `src/app/admin-refresh.css`.
- Models/domain: `src/lib/adminMaster.ts`, `commercialDemo.ts`, new `adminSettings.ts`, `adminSchema.ts`, `adminAccess.ts`, `expiryEmail.ts`, `adminClient.ts`.
- API: new `src/app/api/mock/admin/[resource]/route.ts`.
- Shared styling/chrome: `src/app/system-controls.css`, `workspace-theme.css`, `layout.tsx`, `src/components/AppChrome.tsx`.
- Examples/tests: `data/seed/admin-settings-example.json`, `src/lib/adminRefresh.test.ts`, `tests/admin-refresh.spec.ts`; existing Admin/commercial tests updated for separate navigation and asynchronous saves; commercial/Dashboard assertions allow observed asynchronous loading up to 15 seconds.
- Docs: Admin/feature/API indexes, JSON schema, development, architecture, Reports/Import scope notes, new `ADMIN_REFRESH.md`, `api/admin.md`, `database/admin-data-model.md`, migration 007, complete SQL/Markdown DDL and CHANGELOG.

All originals were backed up before editing in **`artifacts/admin-system-refresh-1797400428197`**, with **227 original file hashes** in `manifest.json`. The final changed-file inventory and verification record are saved alongside it. Supplied reference documents are preserved. No source was pushed remotely.

## Verification

- Latest completed lint/typecheck runs passed.
- Unit tests: **103/103 passed**, fourteen files, including ten Admin migration/access/email/fixture/navigation tests.
- Final isolated production build passed (`node scripts/verify-editor.mjs --build --timeout=60000`), retaining the user's development build directory.
- Final full Edge run: **72/73 passed**. The remaining logo-reload assertion exceeded its former 5-second limit; the error snapshot already contained the persisted logo. Its targeted wait was raised to 15 seconds and the complete upload/reload/remove scenario passed **1/1** on rerun against the same build. Thus **all 73 scenarios are verified across the full run and targeted rerun**, not a claimed single uninterrupted green run. Earlier selector mistakes in new tests were corrected; three earlier Tenant loading failures also passed on targeted rerun. No application assertion was removed.
- Browser coverage includes Role/User separation and persistence, effective-access API, CC entry/template/schedule save, a simulated email with an audit entry, Tenant edits propagating to the email preview, shared button colors/heights, mobile layout and rejection of stale config saves.
- Complete SQL and Markdown DDL matched exactly; migration 007 is included. **285 local documentation links in 41 Markdown files passed**, and **227/227 original backup hashes matched**, including unchanged supplied reference documents. **No SQL execution is claimed.**

Desktop/mobile screenshots use `artifacts/admin-*.png`. The HTML preview is sandboxed; generated Plan anchors are intentionally not interactive inside that sandbox. A real email adapter prefixes an approved application origin before delivery.

## Production boundary

Role/User setup and the access resolver are configuration readiness features. Existing pages run under local Demo Admin; authenticated login, menu/data enforcement and authoritative server revisions remain required. Email preview/test always returns `sent:false`; enabled settings only project a future run time. SMTP/OAuth, a scheduler, actual PDF attachments, outbox processing and provider delivery telemetry are not running. The proposed DB model describes those future service responsibilities rather than claiming they were deployed. See [workflow](ADMIN_REFRESH.md), [API](api/admin.md), and [database mapping](database/admin-data-model.md).
