# Mock API inventory

## Purpose

The Next.js route handlers under `/api/mock` serve fixtures or calculate responses from a submitted plan. They are stateless. Local Save, Publish, and commercial edits are browser operations.

## HTTP endpoint inventory

| Method | Endpoint | Behavior |
| --- | --- | --- |
| GET | /api/mock/locations | Stable catalog and area/level DEMO assumptions |
| POST | /api/mock/plans/commands | Save/validate/compare/version/publish/history/detail/restore/published snapshot commands |
| GET | /api/mock/floor-plans/{buildingId}/{floorId} | Returns the demo floor plan for a supported building and floor. Terminal 2 Floor 2 defaults to the supplied reference (sample=blank selects an empty plan). |
| GET | /api/mock/floor-plan/spaces?buildingId=terminal-2&floorId=floor-1 | Returns fixture-backed storefront insights. Floor 2 returns its reference spaces and the shared photo catalog (sample=blank selects empty spaces). |
| POST | /api/mock/space-operations/merge | Simulates an edge-adjacent merge and returns the resulting document and event. |
| POST | /api/mock/space-operations/split | Simulates a custom split or restores the previous merge's source footprints. |
| GET, POST | /api/mock/space-operations/space-history | Resolves a space code to its status, current descendants, and events. |
| GET, POST | /api/mock/space-operations/contract-history | Queries signing IDs, current descendants, and related events. |
| GET | /api/mock/space-operations/fixtures | Loads the before, merged, restored, or resplit sample plan and contracts. |
| GET, POST | /api/mock/commercial/tenants | Tenant directory from seed records or a submitted local workspace. |
| GET, POST | /api/mock/commercial/reports | Lease estimates, sample revenue trend, floor occupancy, expiry exposure, and contract history. |
| POST | /api/mock/commercial/tenant-change | Validates a tenant save or removal and returns the change for local persistence. |

See [floor plans by location](floor-plan-by-location.md), [storefront insights](floor-plan-spaces.md), [space operations and history](space-operations.md), and the [commercial workspace API](commercial-workspace.md).

## Browser-local demo services

These features currently use browser storage or local calculations. They are not HTTP endpoints yet.

| Feature | Current implementation | Data location |
| --- | --- | --- |
| Floor plan editing | editorRepository | Location-keyed localStorage and IndexedDB backgrounds |
| Tenant directory and leases | commercialDemo | localStorage |
| Admin settings and demo users | commercialDemo | localStorage |
| Merge/Split in the Editor | Shared geometry and lineage functions | Plan snapshots in localStorage |
| Reports and tenant projections | Stateless HTTP calculations over submitted plans and tenant records | API response; source data remains browser-local |
| Shop logos | Resized WebP data embedded in the tenant record | localStorage |
| Uploaded plan backgrounds | Background repository | IndexedDB |

The real API inventory should add versioned Express routes for plans, spaces, tenants, leases, reports, admin settings, and media uploads before replacing these demo services. Suggested production routes and database mappings are described in [../database/postgresql-schema.md](../database/postgresql-schema.md) and [../architecture/mock-to-production.md](../architecture/mock-to-production.md).

## Shared conventions

- Insights and space-operation responses include `demo: true`. The plan lookup returns a plan document directly.
- IDs in the existing seeded floor plan are stable demo strings. Production database rows should use UUIDs and retain source codes in separate fields.
- Unknown demo locations return HTTP 404 with a structured error containing code and message.
- Request validation and response parsing use Zod schemas.
- The browser uses same-origin /api/mock routes. A future real API should use a configurable API base URL and /api/v1.
- Do not cache writes in the browser as if they had reached the server. The Editor's Save action continues to mean saved locally.

## Production API rollout checklist

When changing an API or its persisted data, update the endpoint contract, the matching fixtures and the PostgreSQL schema documentation in the same change. Keep the Markdown DDL and its executable SQL copy in sync.

1. Implement the versioned Express contracts and PostgreSQL transactions.
2. Add authentication, role checks, request IDs, structured logging, rate limits, and audit events at the API boundary.
3. Move image and document bytes to private object storage and keep object keys in PostgreSQL.
4. Replace mock clients one domain at a time. Keep the local adapter available for demo mode.
5. Run contract tests against both mock and production implementations.

## Editor upgrade

All catalog scope fixtures are supported; GET /api/mock/locations and POST /api/mock/plans/commands are added. Floor 2 now defaults to its supplied reference; sample=blank requests an empty plan. See [reference fixtures and data relationships](../REFERENCE_PLANS.md). See [Editor contracts](editor-workflow.md) for revisions, command errors, idempotency and the explicit browser/real-backend boundary.

## Executive Dashboard

GET/POST /api/mock/commercial/dashboard adds a stateless projection of the existing commercial workspace with validated filters. [Endpoint, fields and examples](dashboard.md).


## Data Import and operational workspace

GET `/api/mock/imports/schemas`, GET `/api/mock/imports/template`, POST `/api/mock/imports/parse`, POST `/api/mock/imports/preview`, POST `/api/mock/imports/commit`. [Request, validation, idempotency and errors](data-import.md). Commercial workspace accepts optional operationalData; Reports exposes financialHistory/importedRevenue and Dashboard shares confirmed imports. POST `/api/mock/floor-plan/spaces` projects imported revenue and meter history over provided plan/lineage.


## Report catalog / export

GET/POST `/api/mock/commercial/analytics` and POST `/api/mock/reports/export` provide 11 shared-source projections and real XLSX exports. Original `/commercial/reports` remains available. [Filters, financial fields, response and source semantics](reports.md). Optional Tenant financial fields are shared by Tenant save, import, Viewer and Dashboard.


## Tenant workflows

POST `/api/mock/leases/directory`, `/commands`, `/history`, `/demo-pdf` and `/pdf-metadata`. [Complete contracts](leases.md). Existing commercial directory stays unpaged for compatibility; new directory pages contain 20 records. Contact/deposit/alert/document/renewal metadata and shared date-aware projections are described there.


## Admin configuration and effective access

GET `/api/mock/admin/config`, POST `/api/mock/admin/commands`, `/access`, `/email-preview`, `/email-test`. [DTOs, validation and simulated delivery boundary](admin.md). Browser saves call the command API before config+audit persistence. Report and dataset IDs are shared with their existing catalogs.


## Resource read scope

Admin and commercial resource screens no longer bootstrap through a default Floor 1 geometry request. See [location endpoint usage](floor-plan-by-location.md) and [commercial workspace loading](commercial-workspace.md). Endpoint shapes and mock JSON schemas are unchanged.

## Hosted response diagnostics

The shared client validates JSON content type and shape before consuming responses; upstream HTML failures report HTTP status and a valid cf-ray instead of a JSON syntax exception. Commercial read-only snapshot queries retry one transient failure after 300 ms. Mutating commands do not auto-retry. API contracts, fixtures and database fields are unchanged. [Hosted diagnosis and recovery](../HOSTED_API_TROUBLESHOOTING.md).
