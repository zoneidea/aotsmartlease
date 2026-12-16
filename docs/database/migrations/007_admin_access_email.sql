-- Proposed production extension; the browser DEMO never executes this SQL.
BEGIN;
SET LOCAL search_path TO dmk_smartspace, public;
ALTER TABLE role_permissions DROP CONSTRAINT IF EXISTS role_permissions_module_key_check;
ALTER TABLE role_permissions ADD CONSTRAINT role_permissions_module_key_check CHECK(module_key IN ('dashboard','editor','viewer','tenants','reports','imports','admin'));
INSERT INTO role_permissions(role_id,module_key,can_view,can_edit,can_publish,can_delete_export)
 SELECT role_id,'dashboard',can_view,false,false,false FROM role_permissions WHERE module_key='reports' ON CONFLICT DO NOTHING;
INSERT INTO role_permissions(role_id,module_key,can_view,can_edit,can_publish,can_delete_export)
 SELECT r.id,'imports',coalesce(r.code='Admin' AND p.can_view AND p.can_edit AND p.can_publish AND p.can_delete_export,false),
 coalesce(r.code='Admin' AND p.can_view AND p.can_edit AND p.can_publish AND p.can_delete_export,false),
 coalesce(r.code='Admin' AND p.can_view AND p.can_edit AND p.can_publish AND p.can_delete_export,false),
 coalesce(r.code='Admin' AND p.can_view AND p.can_edit AND p.can_publish AND p.can_delete_export,false)
 FROM roles r LEFT JOIN role_permissions p ON p.role_id=r.id AND p.module_key='admin' ON CONFLICT DO NOTHING;
ALTER TABLE roles ADD COLUMN IF NOT EXISTS report_scope_mode text NOT NULL DEFAULT 'all' CHECK(report_scope_mode IN ('all','custom'));
ALTER TABLE roles ADD COLUMN IF NOT EXISTS import_scope_mode text NOT NULL DEFAULT 'all' CHECK(import_scope_mode IN ('all','custom'));
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS report_scope_mode text NOT NULL DEFAULT 'inherit' CHECK(report_scope_mode IN ('inherit','custom'));
ALTER TABLE app_users ADD COLUMN IF NOT EXISTS import_scope_mode text NOT NULL DEFAULT 'inherit' CHECK(import_scope_mode IN ('inherit','custom'));
CREATE TABLE IF NOT EXISTS role_report_access (
 role_id uuid NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
 report_key text NOT NULL CHECK(report_key IN ('overview','revenue','zoning','concession','occupancy','vacancy','expiry','history','audit','utilities','quality')),
 PRIMARY KEY(role_id,report_key)
);
CREATE TABLE IF NOT EXISTS role_import_access (
 role_id uuid NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
 dataset_key text NOT NULL CHECK(dataset_key IN ('Tenants_Contracts','Monthly_Revenue','Utility_Meters')),
 PRIMARY KEY(role_id,dataset_key)
);
CREATE TABLE IF NOT EXISTS user_report_access (
 user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
 report_key text NOT NULL CHECK(report_key IN ('overview','revenue','zoning','concession','occupancy','vacancy','expiry','history','audit','utilities','quality')),
 PRIMARY KEY(user_id,report_key)
);
CREATE TABLE IF NOT EXISTS user_import_access (
 user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
 dataset_key text NOT NULL CHECK(dataset_key IN ('Tenants_Contracts','Monthly_Revenue','Utility_Meters')),
 PRIMARY KEY(user_id,dataset_key)
);
CREATE TABLE IF NOT EXISTS user_location_access (
 user_id uuid PRIMARY KEY REFERENCES app_users(id) ON DELETE RESTRICT,
 scope_kind text NOT NULL CHECK(scope_kind IN ('all','terminal','building','floor','legacy')),
 terminal_id uuid REFERENCES terminals(id) ON DELETE RESTRICT,
 building_id uuid REFERENCES buildings(id) ON DELETE RESTRICT,
 plan_scope_id uuid REFERENCES plan_scopes(id) ON DELETE RESTRICT,
 legacy_label text,
 CHECK (
  (scope_kind='all' AND terminal_id IS NULL AND building_id IS NULL AND plan_scope_id IS NULL) OR
  (scope_kind='terminal' AND terminal_id IS NOT NULL AND building_id IS NULL AND plan_scope_id IS NULL) OR
  (scope_kind='building' AND terminal_id IS NULL AND building_id IS NOT NULL AND plan_scope_id IS NULL) OR
  (scope_kind='floor' AND terminal_id IS NULL AND building_id IS NOT NULL AND plan_scope_id IS NOT NULL) OR
  (scope_kind='legacy' AND legacy_label IS NOT NULL AND terminal_id IS NULL AND building_id IS NULL AND plan_scope_id IS NULL)
 )
);
CREATE TABLE IF NOT EXISTS expiry_email_settings (
 venue_id uuid PRIMARY KEY REFERENCES venues(id) ON DELETE RESTRICT,
 schedule_enabled boolean NOT NULL DEFAULT false,
 to_addresses text[] NOT NULL DEFAULT '{}', cc_addresses text[] NOT NULL DEFAULT '{}',
 frequency text NOT NULL DEFAULT 'weekdays' CHECK(frequency IN ('daily','weekdays','weekly','monthly')),
 scheduled_time time NOT NULL DEFAULT '08:00', timezone text NOT NULL DEFAULT 'Asia/Bangkok' CHECK(timezone='Asia/Bangkok'),
 weekday smallint NOT NULL DEFAULT 1 CHECK(weekday BETWEEN 0 AND 6),
 monthday smallint NOT NULL DEFAULT 1 CHECK(monthday BETWEEN 1 AND 28),
 sender_name text NOT NULL, reply_to text,
 output_format text NOT NULL DEFAULT 'html' CHECK(output_format IN ('html','text','html-pdf')),
 language text NOT NULL DEFAULT 'en' CHECK(language IN ('en','th')),
 priority text NOT NULL DEFAULT 'normal' CHECK(priority IN ('normal','high')),
 subject_template text NOT NULL CHECK(length(subject_template) BETWEEN 1 AND 240 AND position(chr(10) IN subject_template)=0 AND position(chr(13) IN subject_template)=0),
 opening_message text NOT NULL DEFAULT '' CHECK(length(opening_message)<=4000),
 table_columns text[] NOT NULL DEFAULT ARRAY['spaceId','tenant','contractNumber','expiryDate','floorplanLink'],
 revision bigint NOT NULL DEFAULT 0,
 updated_by uuid REFERENCES app_users(id) ON DELETE RESTRICT,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS expiry_email_role_recipients (
 venue_id uuid NOT NULL REFERENCES expiry_email_settings(venue_id) ON DELETE RESTRICT,
 role_id uuid NOT NULL REFERENCES roles(id) ON DELETE RESTRICT,
 PRIMARY KEY(venue_id,role_id)
);
CREATE TABLE IF NOT EXISTS expiry_email_rule_bindings (
 venue_id uuid NOT NULL REFERENCES expiry_email_settings(venue_id) ON DELETE RESTRICT,
 rule_id uuid NOT NULL REFERENCES expiry_alert_rules(id) ON DELETE RESTRICT,
 PRIMARY KEY(venue_id,rule_id)
);
-- Optional real-service outbox. No such jobs are enqueued/sent by the DEMO.
CREATE TABLE IF NOT EXISTS notification_outbox (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 venue_id uuid NOT NULL REFERENCES expiry_email_settings(venue_id) ON DELETE RESTRICT,
 idempotency_key text NOT NULL UNIQUE,
 scheduled_for timestamptz NOT NULL,
 recipient text NOT NULL,
 status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','processing','sent','failed','skipped')),
 payload_snapshot jsonb NOT NULL,
 attempts integer NOT NULL DEFAULT 0 CHECK(attempts>=0),
 provider_message_id text, last_error text,
 created_at timestamptz NOT NULL DEFAULT now(), sent_at timestamptz
);
CREATE INDEX IF NOT EXISTS notification_outbox_due_idx ON notification_outbox(status,scheduled_for);
-- Service checks: authenticated actor, expected configuration revision, normalized
-- unique identities, valid FK ancestry, at least one enabled admin, valid email
-- addresses/counts, supported distinct columns/tokens, enabled selected tiers,
-- and nonempty recipients before enabling a production schedule.
-- User overrides INTERSECT the role grants; missing View denies module actions.
-- Unknown legacy text scopes grant no location rows until reviewed. Preserve
-- user_roles.scope_label for migration; map Pier/Bus Gate labels to plan_scopes.
-- Role recipients receive only contracts within their location scope; explicit
-- To/CC recipients are workspace recipients. Apply this filter before rendering.
-- SMTP/OAuth credentials belong in server secret storage, never these tables,
-- browser storage, mock JSON, logs or frontend environment variables.
-- A worker must honor timezone/frequency, idempotency, retry/backoff and current
-- disabled status; do not treat browser mock test events as delivery evidence.
COMMIT;
