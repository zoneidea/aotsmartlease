# DMK SmartSpace documentation

[Facility image tracing, templates and rollback](FACILITY_SHAPES.md) · [Mock DTO](api/facility-shapes.md) · [DB mapping](database/facility-shapes-model.md)

[Viewer shallow blocks, selected-space pin and rollback backup](VIEWER_BLOCK_PRESENTATION.md)

[Latest implementation rollback and recovery archive](ROLLBACK.md)

DMK SmartSpace is a Next.js demo commercial workspace. Floor plans, tenants, contracts, and settings are stored in the browser. The mock HTTP routes provide fixtures and calculate simulated space changes. Deployment infrastructure and PostgreSQL are documented as the production design.

| Guide | Look here for |
| --- | --- |
| [Project README](../README.md) | Start the demo and find its pages |
| [Supplied reference plans](REFERENCE_PLANS.md) | Current drawing assets, block coverage, calibration limits and data compatibility |
| [Executive Dashboard](DASHBOARD.md) | Shared KPIs, forecasts, historical coverage and live workspace updates |
| [Feature inventory](README_FEATURES.md) | Implemented user workflows, limits, and floor coverage |
| [Thai / English interface](LANGUAGE.md) | UI-only TH/EN switch, original data display, preference storage and translation maintenance |
| [Language preference data boundary](database/language-preference.md) | Browser-only preference, preserved displayed/stored business values and unchanged database/API schema |
| [Administration](ADMIN.md) | Role groups, zone colors, alerts, floor registry, and audit events |
| [Development and testing](DEVELOPMENT.md) | Install, build, verify, and reproduce acceptance scenarios |
| [JSON documents and browser data](JSON_SCHEMA.md) | Plan fields, storage keys, geometry, and compatibility |
| [Mock API inventory](api/README.md) | Available methods, routes, fixtures, and request contracts |
| [Current and target architecture](architecture/mock-to-production.md) | Module responsibilities, data flows, and production integration |
| [PostgreSQL schema](database/postgresql-schema.md) | Proposed tables, application rules, and [executable DDL](database/postgresql-schema.sql) |
| [Change log](CHANGELOG.md) | Changes and their verification |
| [GitHub publication](GITHUB_PUBLISH.md) | Repository/branch, source exclusions, preserving history and push verification |

Update the affected guide and the change log as part of every project change. Link new guides here. [Repository instructions](../AGENTS.md)

## Editor v2 update

- [Measured editing, versions and publish](EDITOR_WORKFLOW.md)
- [Complete DEMO location coverage and installation](DEMO_DATASET.md)
- [Cross-page impact and acceptance](EDITOR_ACCEPTANCE.md)
- [Editor command API](api/editor-workflow.md)
- [Data dictionary and migration](database/editor-data-model.md)

These guides supersede older statements about unversioned Save/Publish, two-location fixture coverage and draft-only Viewer projection. The runtime remains a browser-local DEMO.

[Editor implementation report, file inventory and production limits](EDITOR_IMPLEMENTATION_REPORT.md)

[Reference update file inventory and verification report](REFERENCE_IMPLEMENTATION_REPORT.md)


## Data Import

[Data Import workflow and limits](DATA_IMPORT.md) · [Mock endpoints](api/data-import.md) · [Field-to-database mapping](database/data-import-model.md) · [Migration 004](database/migrations/004_data_import.sql). Includes XLSX/CSV preview, explicit confirmation, row errors, provenance and shared cross-page projections.

[Data Import implementation inventory, backup and verification](DATA_IMPORT_IMPLEMENTATION.md)


## Report catalog refresh

[11-report catalog, source coverage and user workflow](REPORTS.md) · [Analytics/export API](api/reports.md) · [Financial field and database mapping](database/report-data-model.md). Includes explicit contract PTAX/TSC/concession rules, related Tenant/Import/Viewer/Dashboard fields and transparent unknown/partial source values.

[Reports implementation inventory, source backup and verification](REPORTS_IMPLEMENTATION.md)


## Tenant & lease workflows

[Directory, create/edit/renew, contract PDF and full history](TENANTS.md) · [Mock API](api/leases.md) · [DB field mapping / migration 006](database/lease-data-model.md) · [Implementation and verification](TENANTS_IMPLEMENTATION.md). Includes 20-row pages, genuine local PDF attachments, immutable successor terms and shared effective-date metrics.


## Admin refresh and shared action controls

[Role/User separation, scoped access, expiry email preview and shared cyan button sizes](ADMIN_REFRESH.md) · [Admin API](api/admin.md) · [DB mapping / migration 007](database/admin-data-model.md) · [Implementation and checks](ADMIN_IMPLEMENTATION.md). All seven modules, eleven reports and three import datasets use shared identifiers. Actual mail delivery and authentication remain outside the browser demo.

[Hosted API failures and recovery](HOSTED_API_TROUBLESHOOTING.md): workers.dev findings, HTTP/JSON diagnostics, safe read retries and runtime log/deployment checks.
