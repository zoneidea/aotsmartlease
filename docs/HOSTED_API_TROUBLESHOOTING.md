# Hosted API failures and recovery

## Verified on 2026-12-17 (Asia/Bangkok)

The reported workers.dev screenshots show a report JSON parse failure on an HTML response and a document-level Dashboard Internal Server Error. At inspection, both /dashboard and /reports returned HTTP 200 HTML. /api/mock/locations returned HTTP 200 JSON. A malformed analytics POST returned HTTP 400 structured JSON. Edge loaded both pages and their real workspace POSTs successfully: Dashboard 200 JSON, analytics 200 JSON. Twelve additional sequential read-only analytics requests all returned 200 JSON (about 177 KB request / 537 KB response with fresh DEMO data).

The historical server error was not reproduced. We cannot determine its server-side exception, Cloudflare CPU/memory limits, or deployment version from the screenshots. Cloudflare deployment settings and runtime logs were not available; the user does not know the deployment method. Do not describe missing routes, Workers quota exhaustion, or an adapter fault as confirmed causes. The successful API calls rule out a consistently missing route for the tested deployment, not an intermittent runtime failure.

## Implemented client fix

- Shared JSON reader checks Content-Type, HTTP status, JSON syntax and object shape. HTML upstream errors and successful SPA fallback responses produce a readable message with HTTP status instead of Unexpected token '<'. A valid Cloudflare cf-ray is included for log correlation; HTML bodies are not displayed or logged.
- Existing structured API error messages are preserved with HTTP status. This covers commercial queries, Editor commands/plan loading, Admin, leases, imports, fixture reads and failed Excel exports. Successful Excel/PDF downloads remain binary.
- Commercial read-only snapshot queries retry once after 300 ms on network failure or HTTP 500/502/503/504/520?524. Filters/workspace/body remain identical. Cancellation stops backoff. No automatic retries for validation/authentication errors, invalid successful responses, lease/Admin/import/Editor commands or legacy tenant changes.
- Reports and Dashboard show unavailable on failure. Failed commercial loads clear obsolete result data and disable report exports; Retry reads the current browser workspace again. No reset, seed replacement or deletion of localStorage/IndexedDB.
- This handles a failed API response after the app loads. It cannot repair a Workers failure that prevents the initial /dashboard HTML document from loading.

## If the hosted error returns

1. In browser Network, record the failing URL, method, status, Content-Type, cf-ray and time. Avoid sharing contract request bodies or browser storage. Do not clear browser data as a troubleshooting step.
2. In Cloudflare Workers & Pages, open the deployed aotsmartlease Worker, then Observability / Logs. Reproduce once and correlate the request ID/time. Check the actual exception and resource-limit metrics before changing limits or code.
3. Confirm the active deployment commit and its build/deploy commands. This repository's npm run build produces a Next.js server build. It contains dynamic API routes and is not a static site: uploading only .next/static or using an HTML SPA fallback for /api/* is insufficient.
4. For an existing Next.js app using OpenNext, follow the official [Cloudflare guide](https://developers.cloudflare.com/workers/framework-guides/web-apps/opennext/) and [OpenNext existing-project setup](https://opennext.js.org/cloudflare/get-started). The runtime must run route handlers and the generated Worker, with matching generated assets and Node compatibility. This repo has no checked-in Wrangler/OpenNext configuration; the deployment method must be identified before replacing it. No adapter/stack migration was made in this fix.
5. Keep NEXT_PUBLIC_API_MODE=mock for this DEMO. Real mode requires the intended /api/v1 base and compatible backend contracts. A response with HTTP 200 text/html indicates routing/base URL/fallback trouble; repeated 5xx requires server logs.
6. Apply source changes through the actual existing deployment pipeline, then retest Dashboard and Reports in the same browser profile that holds the user's local data. This working-tree fix has not been deployed or pushed by this task.

## Data / database impact

No endpoint, payload, response field, mock fixture, SQL column or persistence key changed. Diagnostic status/request IDs are transient client error metadata, not database fields or fake audit events. See [API conventions](api/README.md) and [report field mapping](database/report-data-model.md).

## Verification

Originals: artifacts/api-response-recovery-1797496646368 (14 source/document files plus SHA-256 manifest). New tests cover HTML/malformed JSON, structured errors, bounded retries and cancellation; browser checks cover transient recovery, persistent report errors/manual Retry, disabled exports and Dashboard recovery. Lint and typecheck passed; 112/112 unit tests (15 files) passed; isolated Next.js production build in .next-editor-verify passed; full Edge integration/UI regression passed 78/78 (including three new API recovery cases). Backup hashes matched 14/14 originals; all 295 relative documentation links resolved. git diff --check passed. No dependencies, deployment configuration or database schema changed.

Read-only hosted inspection metadata is saved in artifacts/api-response-recovery-1797496646368/live-inspection.json. No response bodies or workspace payloads were saved.
