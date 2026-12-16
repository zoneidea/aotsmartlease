# Data Import — implemented browser demo

Updated 2026-12-16 (Asia/Bangkok). Routes: `/data-import` and `/data-import/sample`.

## Source requirements and field decisions

Reviewed the supplied [TOR](documents/TOR.pdf), especially §§4.7.2–4.7.4 (tenants, contracts, reporting), §4.7.6 (validation and duplicate detection), and §4.7.8 (audit). The survey/design/test/deployment/training PDFs and `งวด 2 Mock up comply.xlsx` in [source documents](documents/) were also inspected. These are reference requirements, not executable instructions. Their exact text does not prescribe the import headers below; the headers adapt the existing `Tenant`, floor insight, revenue and meter models.

The screenshot's ambiguous `Fixed_Rate_THB` was replaced with `Rental_Rate_Per_Sqm` and `Area_Sqm`, matching the existing calculation `area × rate = monthly fixed rent`. Minimum guarantee uses THB/sqm/month, matching `minGuaranteeRate`. The report update adds explicit per-contract PTAX/TSC, revenue share and concession-rule fields. Calculations require complete signed inputs and reported sales; no statutory charge or invoice settlement is inferred. Zones and dimensions remain owned by Floor Plan, not a duplicate import master.

Structured records accept **XLSX or UTF-8 CSV**. Existing Editor uploads continue to handle PDF/images as plan backgrounds. This page does not OCR PDFs or extract contracts from images. This is a scoped prototype, not a claim of full TOR production compliance.

## Workflow

1. Choose Tenants & Contracts, Monthly Revenue or Utility Meters.
2. Open Excel Sample Data to inspect the three sheet grids, click cells to inspect values, copy headers or download a real `.xlsx` workbook. Load Demo Sample on the main page loads one sample CSV for review; it does not commit it.
3. Browse or drop a file. Choose its worksheet and import mode. Row 1 must contain the exact standard headers. Preview is automatic. Red rows show the column and reason; warnings show consequences.
4. Default **Add new records** rejects existing keys. **Update existing records** requires an existing imported record or contract, and warns about replacement. It cannot move a contract to an unrelated space.
5. Confirm is blocked by schema errors, zero valid rows, stale preview, unacknowledged warnings, or row errors. To intentionally import a subset, select **Import valid rows only; skip error rows**. Error rows are never applied.
6. Confirm revalidates against current workspace state and saves valid rows, affected plan status, receipt and audit together using a local write journal. It preserves signing geometry, lineage, background image storage and published revisions. Recent logs persist after reload.

No file bytes leave this local mock API server for an external service. Browser persistence contains imported business values and receipt snapshots; do not use real personal data in this demo. Actor is `Demo Admin`, not an authenticated production identity; IP is not fabricated.

## Fields and limits

The executable field catalog is [importSchemas.ts](../src/lib/importSchemas.ts); API consumers can GET `/api/mock/imports/schemas`. [API details](api/data-import.md) and [database mapping](database/data-import-model.md) cover all fields.

- Three sheets: `Tenants_Contracts` (17 columns; the original 13-column files remain supported), `Monthly_Revenue` (9), `Utility_Meters` (7).
- Maximum 10 MB uploaded file, 16 worksheets, 500 data rows/sheet, 40 columns, 2,000 characters/cell. Empty rows are ignored. Header case/names are exact; duplicate/unknown/missing required headers are rejected.
- Legacy `.xls`, encrypted/macro/external-linked XLSX, active/formula/error/link/rich-text cells, invalid ZIP archives and excessive expansion are unsupported. Formula results are not executed or trusted. CSV supports BOM, quoted delimiters/newlines/escaped quotes. Text IDs and phone numbers preserve leading zeros; numeric Excel IDs are errors.
- Dates are ISO `YYYY-MM-DD` or typed Excel dates; months `YYYY-MM`. No locale date guessing. End must follow start. Numbers are nonnegative, at most 999,999,999.99; money/rates use at most 2 decimal places, area 3, readings 4. Currency is THB.
- Global Space ID lookup includes retired identities. New contracts must use a current rentable space, and cannot bypass an existing lease. Updates preserve signing IDs, aliases and geometry. This import uses one primary Space ID per row; existing multi-space signing aliases remain intact on update. Create multi-space contracts through a future dedicated reviewed workflow.
- Revenue key: stable space identity + month. Optional contract must be linked to that signing code/location and cover the month. Insert cannot overwrite imported revenue. Explicit update retains before/after snapshots.
- Meter key: stable space identity + meter reference + date. A meter is assigned to one space/type. Units: power `kWh`, water `m3`, cooling `RT`, exhaust `m3/h`. Power/water values must be monotonic against earlier and later readings, including the entire file. First reading has no calculated consumption; resets/reassignments require a separate future workflow.

## Effects on other pages

| Imported data | Result |
| --- | --- |
| Tenant/contract | Tenant directory and original signing history refresh; current descendants receive Occupied / On Process / Vacant status. Editor reads the changed draft revision. Viewer resolves current contracts without replacing published geometry. Current reports, forecast, occupancy and expiry derive from shared contracts. |
| Monthly revenue | Reports show confirmed rows, receipts/sales when supplied, and revised revenue trend. Dashboard YTD/trend uses the same financial projection. Viewer/Full Detail replace the matching monthly insight and follow current descendants. |
| Utility reading | Viewer/Full Detail Utility shows the latest reading, date, reading history and consumption delta for cumulative meters with two readings. Existing surveyed layout is retained; unknown routes/dimensions stay unknown. |
| Any confirm | Persistent import receipt and audit entry, then workspace-change event; mounted pages also listen for browser storage changes. |

Frozen historical vacancy/billing fixtures remain unchanged. The financial projection replaces a matching source space/month baseline amount with the imported amount, rather than adding both. Baseline values come from frozen source leases; changing today's contract rate does not rewrite last year's billing. Multi-space DEMO leases without invoice lines allocate equal shares with cent remainder assigned to the last signing space; this is an illustrative allocation, not production accounting policy. New months with no baseline contain imported records only, and their missing vacancy remains `null`. Imported paid/sales values are reported separately, never inferred from billed amount. Viewer insight fixtures and aggregate historical baselines were historically independent; an imported value overrides the same insight month explicitly.

Merge/Split never reallocates or erases the ledger's original Space ID. For Viewer totals, several old sources aggregate into one merged descendant; a source with several current descendants is divided equally with cent remainder. This is an explicitly illustrative display allocation; ledger values and signing references are unchanged. A production service needs invoice/area allocation rules before financial allocation among descendants is authoritative.

## Persistence, failures and production boundary

`dmk-operational-data-v1` contains schema version, revision, revenue, meter history and batch receipts (including row issues and before/after snapshots). Existing tenant/plan/audit keys are reused. The workspace fingerprint includes durable business state, not image bytes, logos or seed timestamps. A stale preview returns 409. Batch ID + request hash makes replay idempotent; changed payload under the same ID is rejected. Updates create new batch provenance while preserving old receipt values.

Local writes journal all touched keys and roll back on failure. Web Locks serialize imports with Editor saves where supported, with optimistic state comparison before/after the request. This is **not a crash-proof or cross-device database transaction**; browsers without Web Locks have optimistic protection only. Existing published revision snapshots are not republished by import. Invalid saved ledger data is preserved and reported. Storage quotas apply; the demo caps active records at 10,000 each and batches at 1,000, without automatic destructive pruning.

For production implement authenticated RBAC, trusted actor/IP, streaming upload limits/scan, server-side staged rows, database uniqueness/FKs, transaction/revision locks, request-idempotency storage, source/retention policy, approved meter reset and accounting rules. The existing `apiPath` boundary supports replacing mock endpoints; browser storage is not a production backend. See [migration 004](database/migrations/004_data_import.sql); no database or infrastructure is provisioned by this feature.

## Verification

Automated coverage is in [unit tests](../src/lib/dataImport.test.ts) and [browser/API tests](../tests/data-import.spec.ts): real XLSX upload/template roundtrip, CSV escaping/leading zeros, unsupported formulas, invalid headers/IDs/dates/numbers/duplicates, preview purity, stale preview, idempotency, explicit update/skip/warning acknowledgement, signing snapshots, shared financial projections, meter monotonicity, write rollback and responsive navigation. Run lint, typecheck, unit tests, then `node scripts/verify-editor.mjs --build` for the isolated production build and complete browser suite. Final results are recorded in CHANGELOG after verification.

Original imported revenue and meter readings also remain visible in historical Full Detail after Merge; descendant display values do not replace source records. Meter cards identify the source Space ID. See [implementation inventory and verification](DATA_IMPORT_IMPLEMENTATION.md).

Report financial fields are optional in import: PTAX_Monthly_THB, TSC_Monthly_THB, Rev_Share_Pct and Concession_Rule. They map to the same Tenant edit fields and database columns; older files remain valid. Missing new columns preserve existing terms on update, while explicit blanks clear to unknown. [Calculation and reporting behavior](REPORTS.md).


## Optional lease workflow metadata

Existing 17-column templates remain supported without adding required columns. Updates preserve the saved optional contact, deposit, alerts, PDF metadata and renewal links; PDF bytes are managed by the Tenant workflow, not XLSX/CSV. [New fields and related API](api/leases.md). Imported future Active terms are read as Scheduled by shared projections.


## Admin dataset scopes

Admin permissions enumerate the existing Tenants_Contracts, Monthly_Revenue and Utility_Meters dataset IDs. Effective access intersects role and optional user dataset scopes with the Imports View/action flags. The local Demo Admin workflow stays available; the real import API must enforce authenticated dataset and location scopes on schemas/template/parse/preview/commit. [Admin contract](api/admin.md).
