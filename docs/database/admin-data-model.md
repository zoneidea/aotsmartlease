# Admin access and expiry email data model

[Migration 007](migrations/007_admin_access_email.sql) is proposed production DDL, included in the complete SQL/Markdown baseline. **No SQL was executed.** Existing master, user, role, plan scope and audit tables remain in use.

| DTO | PostgreSQL mapping |
| --- | --- |
| roles[].permissions | `role_permissions`, now seven module keys including dashboard/imports; existing four action columns retained |
| role reportIds / importDatasets | `roles.report_scope_mode/import_scope_mode` (`all` when absent, `custom` when explicit) + `role_report_access` / `role_import_access`. Explicit empty custom lists deny all. |
| user reportIds / importDatasets | `app_users.report_scope_mode/import_scope_mode` (`inherit` or `custom`) + user access join tables. Effective permission is intersection with role, never union. |
| accessScope | `user_location_access` (all/terminal/building/floor); terminal/building/plan_scope FK. Pier/Bus Gate compatibility floor labels map to plan_scopes, not invented levels. Validate FK ancestry in the service. |
| legacy user.scope | Preserve `user_roles.scope_label` and optional `user_location_access.legacy_label`; unknown free text is `legacy` with no location grant until reviewed. |
| emailSettings | `expiry_email_settings` per venue: To/CC, schedule/frequency/Bangkok time/weekday/monthday, sender/reply-to, format/language/priority, subject/message/columns and revision |
| email roleIds / ruleIds | `expiry_email_role_recipients` and `expiry_email_rule_bindings` RESTRICT references |
| Admin saves / simulated tests | Existing `audit_log` for actor/action/target/date. Browser Demo Admin events are not authenticated delivery evidence. |
| Future scheduled deliveries | Optional `notification_outbox` with recipient, immutable scoped payload, unique idempotency key, attempts/status/provider result. The mock creates no outbox rows. |

The legacy five-module migration derives Dashboard View from Reports View and starts Imports denied except the known fully privileged `Admin` role, matching runtime compatibility rules. Review role code/ID mapping before applying to a real installation. New default seed roles may explicitly configure different allowed actions. Existing users/role assignments/colors/rules are preserved. Production must protect the last enabled user with Admin View/Edit in the transaction; UI validation alone is insufficient.

Absent scope arrays and explicit empty arrays differ. Multiple roles per user exist in the baseline DB, while the current demo assigns one role. A real multi-role policy must be specified explicitly before combining grants; do not silently grant a union beyond the demo's intersection semantics.

Validate nonempty/distinct supported columns, supported variable names, recipients and enabled rule references before scheduling. Same-venue role/rule references, valid addresses/count limits and whitespace/CRLF checks are service rules beyond simple FK/type checks. Role recipients receive only records in their effective location scope. Direct To/CC are explicit workspace recipients. Disabled users are excluded; unresolved legacy scopes return no location rows.

SQL defaults scheduling to false. Enabling a local mock flag does not authorize deploying a real mail worker. Production needs a reviewed provider/sender identity, authenticated configuration edits, transactional outbox creation, retry/backoff, deduplication, provider receipt processing and monitoring. Credentials live in server secrets, never these DTOs/tables/browser logs. No duplicate tenant/rent table is added: previews derive current valid terms, per-lease alert preferences and existing threshold rules. Past accounting and signing snapshots remain unchanged.

Global cyan/button size tokens are frontend presentation and require **no database columns**. [Current UI behavior and migration boundaries](../ADMIN_REFRESH.md).
