# Administration mock API

These stateless endpoints provide DEMO configuration validation and projections. They accept the browser's config/context, not authenticated server state. Existing Admin settings now call the command API before local saving; no mail is delivered.

| Method / route | Input / output |
| --- | --- |
| GET `/api/mock/admin/config` | `{demo:true,admin}` from current seed defaults. Does not return another browser's saved config. |
| POST `/api/mock/admin/commands` | `{admin,next,workspace}` → `{demo:true,admin:validatedNext,changed}`. Browser commits config+audit under its shared lock after stale checks. |
| POST `/api/mock/admin/access` | `{admin,userId}` → `{demo,userId,enabled,permissions,reportIds,importDatasets,locations,unresolvedLegacyScope}`. Missing/disabled user returns no grants. |
| POST `/api/mock/admin/email-preview` | `{admin,workspace}` → `{demo,sent:false,delivery:simulated,asOf,headers,nextRunAt,recipients,deliveries,subject,html,text,rows,pdfAttachment}`. |
| POST `/api/mock/admin/email-test` | Same input/preview result with `test:true`; requires at least one valid recipient. Browser logs simulation after success; no send operation occurs. |

Responses use `Cache-Control:no-store`. JSON bodies above 8,000,000 characters return 413; schema/business errors return 422 with `{demo:true,error:{message}}`. Unknown resources return 404. `workspace` uses the existing commercial DTO; plan background bytes and logos are excluded. Real APIs must own the records, actor, expected revision and request limits instead of trusting these posted snapshots.

## Model

Admin adds `emailSettings` to the existing users, roles, zones, alerts, terminals, buildings and preferences. [Typed JSON examples](../../data/seed/admin-settings-example.json) cover a role, user and email settings.

Roles include `permissions` for seven modules and optional `reportIds` (11 report IDs) / `importDatasets` (`Tenants_Contracts`, `Monthly_Revenue`, `Utility_Meters`). Existing permission action keys remain `view,edit,publish,export`; `export` represents the existing Delete/Export column. Missing View denies effective dependent actions. Empty explicit scopes grant none; absent role scopes use the allowed catalog. User scope lists intersect role scope lists. There is no secure client-side login/authorization layer added by these mocks.

User fields include existing `id,name,email,role,enabled,scope?`, plus `accessScope`:

```json
{"kind":"floor","buildingId":"t2-main","floor":"Floor 3"}
```

Other variants: `{kind:all}`, `{kind:terminal,terminalId}`, `{kind:building,buildingId}`. These labels in braces are descriptive shorthand; actual JSON strings require quotes. Optional user `reportIds`/`importDatasets` narrow the role; missing arrays inherit. Legacy scope strings remain available but unresolved custom strings grant no location rows. Existing invalid legacy user emails are retained when unchanged; new/changed addresses must validate, and invalid addresses are excluded from role email recipients.

Email settings have `enabled,to[],cc[],roleIds[],frequency,time,timezone,weekday,monthday,ruleIds[],senderName,replyTo,format,language,priority,subject,message,columns[]`. Validation checks addresses, references, supported template tokens, unique lists/columns, valid time/day, and at least one recipient/enabled rule before enabling. Recipient addresses may appear in config/private API replies; no credentials exist in this model. Audit details identify changed categories/counts rather than dumping the entire template/recipient list.

`rows` retain signing Space codes with current contract dates; each has tenantId/spaceId/tenant (shop name)/contractNumber/expiryDate/monthlyRent (fixed rent)/floorplanLink/building/floor/tier/ruleId/days. The Floor Plan link resolves the first current visible descendant after Merge/Split; with no visible descendant it opens the floor without a selection. Signing codes are not overwritten. Scheduled and ended terms do not appear. `deliveries` holds separately rendered scoped views for each recipient. Explicit To/CC see the workspace digest; role-derived recipients receive only allowed locations. Future production should generate and authorize links from a configured origin.

`nextRunAt` is UTC ISO for the next configured Bangkok occurrence, or null when off. It is a projection, not proof of a queued job. `headers` exposes senderName/replyTo/importance as preview metadata. HTML+PDF returns an explanatory simulated attachment message. No delivery provider IDs, sent timestamps or fabricated successes are produced.

## Transition to a real service

Implement the same DTO semantics in authenticated Express commands; compare ETag/revision, validate same-venue references, lock config/role/user records and audit in one PostgreSQL transaction. Enforce effective scopes on every related read/write/import/export. Move actual schedules to an idempotent outbox/worker with retries and provider telemetry. Use server-only secret storage for SMTP/OAuth and ensure recipient scope filtering happens before rendering. [Database mapping](../database/admin-data-model.md).
