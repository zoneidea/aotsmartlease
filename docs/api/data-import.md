# Data Import mock API

Implemented 2026-12-16. Successful responses are DEMO DATA, stateless and `Cache-Control: no-store`; committed data is applied to the caller's browser workspace. No database writes or external API requests occur. API path selection uses existing `apiTransport.ts`.

| Method / path | Request | Response |
| --- | --- | --- |
| GET `/api/mock/imports/schemas` | none | `{demo:true,datasets:{Tenants_Contracts,Monthly_Revenue,Utility_Meters}}`; each has label, key and fields with name/type/required/rule/example |
| GET `/api/mock/imports/template` | none | XLSX download with three sheets, exact row-1 headers, typed demo samples and frozen header row |
| POST `/api/mock/imports/parse` | multipart field `file` (.xlsx / .csv) | `{demo:true,file:{fileName,fileHash,sheets:[{name,headers,rows}]}}`; cells are string, number or null. SHA-256 hashes original bytes. No persistence. |
| POST `/api/mock/imports/preview` | ImportRequest below | `{demo:true,fingerprint,schemaErrors,rows,total,valid,warnings,errors}`; each row includes Excel row number (starting 2), values, column errors/warnings and normalized candidate only if valid |
| POST `/api/mock/imports/commit` | Same request + fingerprint and explicit acknowledgements | `{demo:true,duplicate,ledger,tenants,statusChanges,batch}`. Revalidates original typed rows. Caller atomically applies returned business data and audit to local persistence. |

## ImportRequest

```json
{
  "dataset": "Monthly_Revenue",
  "mode": "insert",
  "batchId": "example-import-0001",
  "fileName": "revenue.csv",
  "fileHash": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "sheet": {
    "name": "CSV",
    "headers": ["Space_ID", "Period", "Amount_THB", "Currency"],
    "rows": [["R04", "2026-12", 90000, "THB"]]
  },
  "workspace": {
    "plans": ["replace with a complete existing plan document"],
    "tenants": ["replace with existing Tenant records"],
    "expiryDays": 90,
    "operationalData": {"schemaVersion":1,"revision":0,"revenue":[],"meters":[],"batches":[]}
  },
  "skipErrors": false,
  "acceptWarnings": false
}
```

The placeholders above are explanatory, not valid plan/tenant JSON. Use the existing [commercial workspace](commercial-workspace.md) schema and complete [sample fixture](../../data/seed/import-example.json) for concrete sheet values. `fingerprint` comes from preview. Import mode is `insert` or `update`; data type names are exact sheet names. Batch ID is 8–100 ASCII letters/digits/hyphens. JSON snapshot maximum 8 MiB; multipart maximum 10 MiB file plus 64 KiB overhead. Parser ZIP expansion limit is 32 MiB/512 entries. Record/sheet limits are in [the guide](../DATA_IMPORT.md).

`valid` includes rows with warnings, but excludes errors. `warnings` and `errors` count rows, not issue count. Schema errors block the whole sheet. Confirm with errors requires `skipErrors:true`; confirm with valid-row warnings requires `acceptWarnings:true`. An empty/invalid-only file cannot commit. Repeating the same completed batch ID/payload returns `duplicate:true` only when its receipt is included in the submitted ledger; server has no persistent shared state. Changed workspace after preview or reused ID with different payload returns 409 `STALE_PREVIEW`. Other parse/schema/business failures return 422 `INVALID_IMPORT`. Unknown resource returns 404.

## Related API extensions

- `CommercialWorkspace.operationalData?` is accepted by commercial Reports/Dashboard. Reports return `financialHistory` (location/month/amount/source/importedRows) and `importedRevenue` in addition to unchanged `historicalSnapshots`. Trend and Dashboard billed/YTD read financialHistory. Current contractual estimates remain independent.
- POST `/api/mock/floor-plan/spaces` accepts `{plan,operationalData}` (full plan document, background omitted/null); returns the same `FloorPlanMock` shape with imported revenue and latest/history readings resolved to current descendants. GET fixture route remains compatible. Utility `widthM` / `lengthM` may be null when unsurveyed, `route` may be empty, and each system may carry `readings:[{date,reading}]`.
- Contracts use the existing `Tenant` fields. No duplicate contract table/model or geometry-changing import endpoint is introduced. Updated signatures and aliases are retained. Refer to [database mapping](../database/data-import-model.md).

Mock clients supply the workspace intentionally. A real service must obtain authoritative state, actor, permissions and hashes server-side and perform one database transaction; it must not trust a client's ledger or fingerprint as authorization.

Historical Full Detail retains original source amounts/readings after retirement; current descendants receive only the documented display allocation. Commercial/insight projection POST snapshots allow up to 8,000,000 decoded characters and omit batch receipt snapshots to limit payload size.

The Reports extension adds four optional Tenant financial columns (17 total): PTAX_Monthly_THB, TSC_Monthly_THB, Rev_Share_Pct, Concession_Rule. Existing 13-column files still validate; absent new columns preserve old terms on update. [Detailed shared contract](reports.md).
