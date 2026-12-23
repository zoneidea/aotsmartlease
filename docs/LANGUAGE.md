# Thai / English interface

Implemented 23 December 2026 (Asia/Bangkok). Use **TH / EN** in the shared brand bar. The default remains English. Switching updates visible application copy immediately; navigation and reload keep the preference. Other open tabs follow changes. The switch remains available on mobile.

## Coverage

- Dashboard: filters, cards, forecasts, charts, explanatory notes and links.
- Floor Plan Editor: tools, properties, dimensions, background controls, Facilities/tracing/templates, Merge/Split, validation, version/history/publish dialogs and confirmations.
- Floor Plan Viewer: filters, selectors, map controls, inspector Detail/Revenue/Utility/History, empty states and Full Space Detail.
- Tenants: directory/filters/pagination, create/edit/renew forms, financial terms, billing, contract/history pages and PDF viewer controls.
- Reports: all 11 report titles/groups, filters, table headings, explanatory copy and export commands. Report-menu search accepts Thai or English labels.
- Data Import: dataset descriptions, schema rules, upload/preview/validation/confirmation, import logs and workbook sample controls.
- Admin: Roles, Users, Zone colors, Alerts/email configuration, registry, preferences and Audit Log.

The switch changes **website UI only**: navigation, headings, buttons, form labels, help, placeholders and known application feedback. **Displayed data stays in its original language**, including shop/tenant names, Building/Floor names, Zone names, role/user names, statuses, utility records, audit events, IDs, dates, numbers and monetary units. For example, `Terminal 2`, `Floor 1`, `Retail`, `Vacant` and a shop named `Save` keep those exact values when UI labels become Thai. Record dropdown captions and values remain original; synthetic UI options such as “All Buildings” can be translated.

The `DEMO DATA` badge, filenames, source JSON, workbook cells, standard import column names and actual signed/uploaded PDF content are preserved. Email template language remains its independent Admin setting. Excel/CSV contracts and download headers remain interoperable with the existing schema; browser Print/PDF includes the displayed UI and original data.

Schema example cells retain exact input values such as `Active`, while their rule explanations can be Thai. Free-form notes/details, source credits and identifiers are displayed as recorded rather than translated as interface labels.

## Implementation and data boundaries

`src/i18n/LanguageProvider.tsx` initializes a small shared subscription store and updates `html.lang` and the document title. Components subscribe through `useI18n()` and translate at rendering boundaries. There is no DOM text replacement, remote translation service, HTML injection or added package. Existing React state stays mounted; switching does not reset typed form values, filters, selected spaces, drafts or active tabs.

`en.json` uses English UI messages as keys and values; `th.json` provides Thai messages. The normal translator matches explicit UI keys only. Use numbered parameters, e.g. `t("Delete zone {0}", [zone.name])`; parameters are inserted verbatim and never translated recursively. Do not pass an assembled record string to `t()`. The separate `feedback()` path handles known application validation/errors/notices, preserving interpolated IDs and filenames; its bounded cache does not process record cells. Unknown future service diagnostics retain their source text.

`dataDateFormat` and `dataNumberFormat` use each existing fixed data locale in both TH and EN. Dates/month names, Gregorian years, numeric separators, currency and units keep their original display. API/contract ISO dates, Bangkok business-day calculations and financial values are unchanged.

| Storage | Value | Effect |
| --- | --- | --- |
| `localStorage["dmk-language-v1"]` | `en` or `th` (plain string) | This browser's interface preference only |

Missing/invalid preferences fall back to EN. If storage is unavailable, the current tab can switch in memory, but reload persistence is unavailable. The server initially renders EN; the saved browser preference applies after client initialization. Cross-tab synchronization uses only this preference key (or storage clear).

Business storage observers ignore this UI preference key. A language event does not reload plan/Admin/analytics inputs or invalidate an already validated Import preview. Actual workspace changes and existing window-focus refreshes keep their original behavior.

No API request/body/response fields, mock fixtures, PostgreSQL columns or SQL migrations are added. This is browser-local UI state; the database design remains unchanged. The [database boundary](database/language-preference.md) records this explicitly. A future account-level preference would need its own reviewed API/profile migration rather than changing lease or floor-plan records.

## Maintaining translations

Use the shared translator for explicit UI copy, placeholders, tooltips and accessible names. Keep records, IDs, values, CSS classes and payloads outside translation calls. Translate static report/tool/menu catalogs as UI metadata; render API/master-derived labels verbatim. Generic details translate only heading labels; report tables translate only column headings and empty states. All record cells, including status/enum columns, remain original. Preserve canonical option values; translate only independently defined UI options.

Add matching entries to both catalogs, keeping numbered placeholders identical, then run:

```powershell
node scripts/check-translations.mjs
npm run lint
npm run typecheck
npm test
node scripts/verify-editor.mjs --build --timeout=60000
```

The catalog checker validates marked UI literals, static UI copy and placeholder parity, and rejects common record fields or assembled templates passed directly to the UI translator. Unit tests verify exact-key matching, verbatim parameters, feedback, preference isolation, storage failure and invariant date/number display. `tests/language.spec.ts` covers primary/nested routes, all reports, persistence, cross-tab form entry, Editor values, exact read-only Viewer data/captions, Tenant/Report/detail cells, Admin master names that collide with UI keys, import validation and phone controls.

## Backup

The original language feature backup is `artifacts/bilingual-ui-20261223/`. The UI-only correction has a separate pre-edit backup at `artifacts/ui-language-only-20261223/`, including the existing uncommitted feature. Its finalized manifest records SHA-256 hashes. `restore.ps1 -CheckOnly` verifies without restoring; the guarded restore stops on newer edits. Browser-local data is separate. No GitHub push is authorized for this task.

Verification of the UI-only correction is recorded in [CHANGELOG.md](CHANGELOG.md).

Final checks passed: catalog validation, lint, typecheck, 146 unit tests, production build and 26 scoped Edge regressions (including all nine language cases). The earlier full run exercised all 102 cases and identified the corrected day-suffix and stale-directory-form issues. Verified 335 documentation links and the guarded 179-file backup; no rollback or GitHub push was performed.
