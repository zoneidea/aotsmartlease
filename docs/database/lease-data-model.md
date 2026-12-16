# Tenant / lease workflow data mapping

Proposed PostgreSQL migration [006_lease_workflows.sql](migrations/006_lease_workflows.sql) is also included verbatim in the complete [baseline SQL](postgresql-schema.sql) and its Markdown DDL. **Not executed**. Review on a disposable PostgreSQL instance before deployment.

| Demo DTO / data | Production relation / column |
| --- | --- |
| Tenant id | `leases.external_id` for the contract-term DTO; `leases.tenant_id` references the reusable `tenants` party. Never create a duplicate legal party merely because a lease renews. |
| tenantName/shopName/contact/contactPerson/contactEmail/logoDataUrl | Existing `tenants.legal_name/display_name/phone/contact_name/email/logo_asset_id`; logo bytes → private media asset rather than DB text. |
| signingTenantName/signingShopName | `leases.signing_legal_name/signing_shop_name`, nullable for legacy records. Immutable party snapshot distinct from mutable contact/profile. |
| Original spaceCode/spaceCodes/spaceId/signingSpaceIds/signingGeometry | Existing leases.space_id + `lease_space_assignments` signing references/footprint, with original plan unit/frame metadata. Existing lineage events resolve current descendants; never overwrite the signed IDs or geometry. |
| Dates/area/rate/PTAX/TSC/share/minimum/rule | Existing leases fields + migration 005; unknown nullable inputs remain NULL. Changing current terms does not rewrite accounting history. |
| renewedFromId/renewalRootId/renewalReason | `leases.renewed_from_id/renewal_root_id/renewal_reason`; RESTRICT foreign keys and one successor per source. Source end must precede successor start; service enforces acyclic same-lineage relationships. |
| securityDeposit | Existing `lease_security_deposits` gains amount_thb and numeric months 0..60. Amount is agreed metadata, not proof of payment; Paid is demo state. Legacy NULL amount stays unknown. |
| expiryAlertDays | `leases.expiry_alert_inherit` + `lease_alert_days(lease_id,days_before)`; absent DTO inherits Admin, explicit array replaces it. Display risk buckets do not claim notification delivery. |
| documents[] | `lease_documents` retains every metadata version, private `media_assets` FK, kind/page_count/supersedes_document_id/uploaded actor/time. media_assets stores filename/MIME/size/checksum/object key. No raw PDF in source or relational JSON. |
| createdAt/updatedAt | Existing lease timestamps; DB/API owns these in production. |
| dmk-lease-events-v1 | `lease_command_receipts` idempotency + before/after JSONB + authenticated audit_log. Browser actor label and receipt payload are demo-only, not tamperproof audit evidence. |
| historicalOnly/historicalAverageThb | Read-only legacy fixture provenance. Do not materialize zero substitute rates/area as signed terms. Import real historical source records into a reviewed migration/staging process. |

## Transactions and read models

Create/edit/renew must lock the affected leases and all descendant space IDs, check date overlap including scheduled terms, validate existing non-deleted references, and write lease/assignment/document link/receipt/audit in one transaction. A renewal preserves the predecessor row and all its document/accounting references. Future terms are included in booking conflict checks but excluded from current billing/occupancy. Derived phase uses Bangkok business date; do not persist Scheduled into the existing four-status enum.

For a merged space, multiple predecessor leases may exist. Do not issue a successor that overlaps another predecessor's future interval. The demo rejects this conflict and lets the operator review the terms; it does not silently consolidate legal contracts. New unrelated spaces cannot reuse an old Space ID. Contract identifiers are case-insensitive at the API validation boundary; production should also enforce a normalized unique index after checking existing collisions.

Keep imported monthly revenue and historical invoice lines immutable. Current rent estimates, historical averages and actual billed amounts are different measures. A UI edit should invalidate Tenant, Plan overlays, Dashboard and Reports caches, without altering a past invoice or effective published geometry. Worker/outbox jobs can apply notifications/revenue exports after commit. Redis cache/queue does not become a source of truth.

PDF uploads require server streaming limits, valid content, malware scan, private storage, access checks, signed short-lived download URLs, checksums and lifecycle policy. Only classify signing status from trusted evidence; filename/document kind alone proves nothing. Enforce same-lease supersession and append-only receipt/document/signing snapshots in the service and DB privileges. Existing simple FKs do not enforce all interval/lineage constraints; these are required service transaction checks, not claimed as implemented database triggers.

Browser demo storage/journal and its crash/cross-tab limits are described in [TENANTS.md](../TENANTS.md). No new Dashboard/Report aggregate tables are needed: derive them from normalized leases, lineage, imports and historical facts.


Unchanged booking intervals may already coexist on a later merged footprint because originally separate contracts must be retained. Profile/financial corrections must not silently cancel those agreements; changing a booking interval or creating a successor still requires conflict validation. Store an expected version from form opening and merge independent profile media updates deliberately.
