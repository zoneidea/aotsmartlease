# Editor change impact, traceability and acceptance

## Impact matrix

| Change | Draft / Editor | Viewer / detail | Tenants / contracts | Reports / Admin |
|---|---|---|---|---|
| Move/resize/style/name | saved draft changes | previous publication stays until next publish; legacy fallback remains in source metadata, without its Viewer banner; DEMO DATA retained | signing ID/area/rate unchanged | current published metrics change on publication; history stays frozen |
| Retire | reserve ID in retiredSpaces; signed/locked deletion blocked | old published revision stays | contract references protected | exclude retired geometry from next published current population |
| Merge/Split | snapshots/reason/code lineage retained | new published footprint, old-code lookup | signing code unchanged; current descendant set deduplicated | no duplicate contracts/rent; current unit/area metrics follow resulting publication |
| Change background | reference-only update | published reference changes only after publish | no contract update | no automatic rent/area rewrite |
| Change boundary | validate geometry before applying/publishing | published boundary data retained | no lease amendment implied | geometry population unchanged unless spaces explicitly changed |
| Restore | new draft/version; preserve lineage/reservations | previous effective publication remains | no retroactive signing rewrite | frozen monthly fixtures unchanged |
| Add sample | preview/backup/current-location apply | legacy preview or published revision | add missing sample lease IDs only | shared catalog/filters update; sample assumptions visible |
| Master color/location | shared registry; code/usage checks | snapshot style retained | stable IDs; legacy labels supported | used masters protected by existing usage rules |

## Requirement traceability

| Requirement | Implementation / verification |
|---|---|
| TOR 4.7.1.1, plan dimensions/interaction | planDomain, metre Properties, Measure, background controls; geometry/unit tests |
| TOR 4.7.1.2, version/restore | planVersions, repository, governance panel; snapshot/conflict/retirement tests |
| Prior global ID and Merge/Split requirements | knownSpaces/retired reservations, shared topology/lineage, contractLineage multi-space union |
| Survey Terminal 2 four levels + Pier/Bus Gate | location-catalog, demoDataset, generated JSON/SQL; eight-scope validation test |
| TOR tenant/contract history | signing reference DTOs, shared descendant resolver, Viewer facts; merge/restore contract tests |
| TOR dashboard/reporting | area versus unit occupancy; fixed 12-month snapshots; rent-dedup tests |
| Data consistency/API/DB documentation | planCommands/Gateway, API adapter, migration002, seed generator, matching MD/SQL |
| Authentication/audit retention | existing local Demo Admin identity only; authenticated server and centralized append-only retention are production prerequisites |

## Manual acceptance workflow

1. Export existing browser plans/tenant/settings before testing. Open `/`; confirm legacy 14-block Floor 1 and blank Floor 2.
2. Select Floor 3 or an area scope. Inspect DEMO note, select a Space, check geometry sqm vs rentable sqm and signing-contract area.
3. Lock it and try Properties/keyboard/toolbar changes; unlock explicitly. Measure between two points. Try drawing overlap/outside boundary; touching is permitted.
4. Save, enter version reason/date, Create version, reload and inspect snapshot list.
5. Publish with reason/effective date. Open Viewer/detail and Reports. Edit the Draft again; verify Viewer still uses the publication. Publish again to update it.
6. Open another Editor tab with an old token. Save a change in one tab, then attempt save in the stale tab; it must not overwrite newer data.
7. Merge adjacent unlocked spaces, inspect area preview and contracts, publish, search old code, Split Restore and verify the original codes return.
8. Preview version restore or sample replacement, verify backup download and confirm references/history remain intact. Versioned floors cannot be Reset destructively.
9. Confirm Floor 2 remains blank until its sample is explicitly applied. Reapply should not duplicate leases or change another location.
10. Compare Reports unit/area occupancy and CSV population. Historical monthly snapshots must be unchanged by current geometry edits. Fixture paid/sales values remain labelled synthetic.

## Scope and production prerequisites

This work does not add a new Dashboard, a billing/revenue-sharing engine, real SSO/login, live AR or infrastructure. Role settings remain demo configuration. Real mode needs an authenticated transactional API, scope-based history reads, immutable object storage, server-owned actors and reservations, migrations tested on PostgreSQL, rate limits, backups and recovery drills. Pier/Bus Gate levels and dimensions require survey confirmation. Local history has browser quota/trust/crash-consistency limits documented in the workflow.

Automated verification results and remaining failures are recorded in [the change log](CHANGELOG.md). Physical touch devices, other browsers, a live DB and a real backend require their respective environments; an Edge automation pass does not certify all of them.

Reference fixture acceptance: [source mapping and checks](REFERENCE_PLANS.md). Fresh Floor 2/3/4 and Pier 3/4/5 use supplied images, totaling 187 workspace spaces. Existing drafts require preview/backup; old signing records are frozen before a sample replacement. Floor 1 and Bus Gate remain unchanged.
