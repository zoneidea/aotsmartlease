# Dashboard database mapping

The new Dashboard endpoint adds **derived response fields and request filters**, not new persisted business fields. Do not create a duplicate dashboard_totals table or store current KPI values on spaces/leases. No DDL migration is required for this addition; the existing [complete schema](postgresql-schema.sql) and [Markdown DDL](postgresql-schema.md) already supply the source fields below. No PostgreSQL statements were executed.

| API data | Existing PostgreSQL source |
|---|---|
| Building/Floor/main-versus-area | terminals, buildings, levels, plan_scopes, plan_areas; stable IDs replace legacy display labels in a production API |
| Effective current geometry | plan_publications + floor_plan_revisions + space_revision_geometry; select latest effective publication. Draft-only preview is a documented DEMO exception, not production publication. |
| Occupancy / counts / sqm | spaces stable IDs, zoning/status; revision geometry usage_kind/rentable_area_sqm. Exclude common/closed; use the mapped effective lease status as in Reports. |
| Contract rent / average rate | leases.area_sqm, rental_rate_per_sqm, status; signing values remain independent of current geometry |
| Multi-space / Merge / Split | lease_space_assignments + space_change_events + space_change_members; resolve signing identity to current descendants and deduplicate lease IDs before financial sums |
| Opened / not-open / unspecified | leases.opening_status (nullable open/not-open), status Pending; NULL stays unspecified |
| Expiry bands | leases.ends_on and status against the supplied Bangkok asOf date, using the same exclusive bands as Reports |
| Monthly/YTD/vacancy history | occupancy_snapshots.scope_id, period, billed_thb, vacant_units, vacant_sqm, space_states, contract_ids; source labelled frozen DEMO snapshots |
| Chart colors | zone_categories fill/border master values; not copied onto aggregate totals |
| Optional future billing rules | Existing min_guarantee_rate_per_sqm alone does not define a confirmed MAX/revenue-share formula. Add reviewed contract terms/billing ledger fields and migrations only when that business rule is approved. |

Request filters query/building/floor/zoning/spaceStatus/contractStatus/year are transient. Response occupancy/forecast/revenueYtd/vacant/zoning/months/options/readSources are projections of these tables and require no new columns. Current contract totals are counted once even after a split or for a multi-space assignment; filtering one assigned space includes the contract once and does not alter its signed area.

Production query outline: select authorized scopes and effective revisions; resolve active rentable spaces/lineage; select linked leases; aggregate current cards by distinct lease ID; query monthly snapshot rows separately by scope/year. Historical queries must not join today's rate/geometry to reconstruct old billed amounts. Return null for months with no records and scope coverage for partial months. Use separate accounting ledgers for authoritative revenue when implemented; occupancy_snapshots are explicitly DEMO reporting data.

Current page/API use Building/Floor/Year for historical panels and all available filters for current indicators. No new materialized view, Redis cache or queue is required for the current demo. Backend caching may be added only with invalidation after plan publication, lease changes and master updates. [API contract](../api/dashboard.md), [UI behavior](../DASHBOARD.md).
