# Lease workflow mock API

All routes are stateless Next.js mocks. The browser submits its current `workspace` (plans, tenants, expiryDays, optional asOf/operationalData), with image/logo bytes excluded. Do not use client-authoritative workspace, actors or receipt arrays in a real backend. Use authentication, server-owned records and transactions there.

| POST route | Input / response |
| --- | --- |
| `/api/mock/leases/directory` | `{workspace,filters}` → `{demo,asOf,rows,locations,photos,page,pageSize:20,pages,total,summary}`. `summary` covers location scope; rows/total include all filters. |
| `/api/mock/leases/commands` | `{workspace,command,events?}` → `{demo,duplicate,tenants,event,statusChanges}`. The client atomically persists the reply. |
| `/api/mock/leases/history` | `{workspace,id}` → `{demo,asOf,selected,rows}`; each row contains tenant, effective phase, original/current Space IDs, fixedRentThb and derived space status. Prior-use fixture rows have `historicalOnly:true` and optional `historicalAverageThb`; their unknown full terms are not accounting data. |
| `/api/mock/leases/demo-pdf` | `{tenant}` → actual four-page `application/pdf`, explicit unsigned DEMO document. Does not create a lease or attachment. |
| `/api/mock/leases/pdf-metadata` | Multipart `file` → `{demo:true,sha256}` after size/header inspection. Bytes are transient and not saved server-side. PDF.js validates the document/page count before this request. |

JSON requests above 8,000,000 characters return 413. Invalid requests/business changes return 422 with `{demo:true,error:{message}}` (metadata errors use the same message envelope). Unknown resources return 404. Read replies use `Cache-Control:no-store`. The mock upload also checks declared length and actual file size; the real gateway must impose a streaming body limit, authentication and scanning before accepting files.

## Directory filters

`query` up to 200 characters; `buildings?:string[]` (omitted means all, empty means none); `floor`, `status` (including derived Scheduled), `zoning`; `expiry:null|30|60|90`; positive `page`; `pageSize` is exactly 20. Expiry bands are exclusive. Pages clamp to the last available page. Ordering is latest updatedAt first, then existing stable record order. Existing `/api/mock/commercial/tenants` retains its unpaged contract for export/backward compatibility.

## Command

```json
{
  "operationId": "demo-renew-unique-request-01",
  "action": "renew",
  "sourceId": "tenant-r04",
  "expected": "the complete source Tenant DTO when the form opened",
  "tenant": "a complete new Tenant DTO with a new id/contractNumber and dates after the source end",
  "reason": "Renew for the next agreed term"
}
```

The strings describing DTOs above are documentation placeholders, not valid command payloads. [Runnable data fixture](../../data/seed/lease-workflow-examples.json) provides optional-field examples. `create` omits sourceId/expected; `update` supplies the existing DTO in expected and keeps its id/contractNumber/space/location; `renew` supplies expected+sourceId and a fresh tenant id. ID generation belongs to the browser demo; the real service should own durable IDs.

`events` contains prior receipts for idempotency; same operation ID/request returns `duplicate:true`, different payload for that ID is rejected. The receipt includes `id,at,actor,action,reason,request,before,after`. `request` is a byte-free canonical request payload in the demo, not a cryptographic request hash. The DB design uses a SHA-256 hash. Expected-record comparison ignores logo bytes; the client restores logos independently. Production needs version/ETag checks for every mutable resource.

Validation covers unique contract number/ID, date order, positive contract area, current rentable target, retained signing identity, retained old PDFs, source-descendant relationship, one successor and inclusive interval overlap. A future contract reserves its term but does not count as current earned rent. Existing saved original signing shapes/party names remain stable on updates. Legacy records without signing snapshots stay explicitly unverified.

## Additional optional Tenant fields

`contactPerson`, valid `contactEmail`, `securityDeposit:{months:0..60,amountThb>=0,status:Paid|Pending}`, `expiryAlertDays` unique integers 1..365 (absent inherits Admin), `documents[]`, `renewedFromId`, `renewalRootId`, `renewalReason`, `signingTenantName`, `signingShopName`, ISO createdAt/updatedAt. Historical fixture-only fields are read-only.

Each PDF metadata item has `id,fileName,mime:application/pdf,size,pageCount,sha256,uploadedAt,kind:lease|renewal|addendum,supersedesId?`. At most 50 metadata versions per lease; size max 20 MiB/pageCount max 200. No Blob/data URL/private signed URL is sent in these DTOs. Kind `lease` or `renewal` is a classification, **not** verified signing status. Replacement preserves all prior items; renewal does not copy the predecessor's PDF into the new agreement.


The browser retains the expected source **from form opening**, not the latest refreshed row. Business changes during an open form therefore reject the save. Logos are excluded from the wire compare but merged independently at commit so unrelated or unedited logos are not overwritten by a stale form. Existing overlaps caused only by subsequent geometry Merge do not block profile/financial corrections when the booking interval is unchanged; a new/renewed/changed booking still undergoes overlap validation.
