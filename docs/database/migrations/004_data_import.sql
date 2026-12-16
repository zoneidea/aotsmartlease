-- Data Import: proposed production migration; not executed by the browser demo.
BEGIN;
SET LOCAL search_path TO dmk_smartspace, public;

CREATE TABLE IF NOT EXISTS import_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id text NOT NULL UNIQUE,
  dataset text NOT NULL CHECK (dataset IN ('Tenants_Contracts','Monthly_Revenue','Utility_Meters')),
  mode text NOT NULL CHECK (mode IN ('insert','update')),
  file_name text NOT NULL,
  file_sha256 char(64) NOT NULL,
  sheet_name text NOT NULL,
  request_sha256 char(64) NOT NULL,
  workspace_fingerprint char(64) NOT NULL,
  imported_by uuid REFERENCES app_users(id) ON DELETE RESTRICT,
  actor_label text NOT NULL,
  imported_at timestamptz NOT NULL DEFAULT now(),
  imported_rows integer NOT NULL CHECK (imported_rows >= 0),
  skipped_rows integer NOT NULL CHECK (skipped_rows >= 0),
  status text NOT NULL CHECK (status IN ('Completed','Completed with skips')),
  CHECK (file_sha256 ~ '^[a-f0-9]{64}$'),
  CHECK (request_sha256 ~ '^[a-f0-9]{64}$')
);
CREATE INDEX IF NOT EXISTS import_batches_date_idx ON import_batches(imported_at DESC);

CREATE TABLE IF NOT EXISTS import_rows (
  batch_id uuid NOT NULL REFERENCES import_batches(id) ON DELETE RESTRICT,
  row_number integer NOT NULL CHECK (row_number >= 2),
  status text NOT NULL CHECK (status IN ('Imported','Skipped')),
  issues jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(issues) = 'array'),
  before_snapshot jsonb,
  after_snapshot jsonb,
  PRIMARY KEY (batch_id, row_number)
);

ALTER TABLE monthly_revenue ADD COLUMN IF NOT EXISTS paid_thb numeric(14,2) CHECK (paid_thb >= 0);
ALTER TABLE monthly_revenue ADD COLUMN IF NOT EXISTS gross_sales_thb numeric(14,2) CHECK (gross_sales_thb >= 0);
ALTER TABLE monthly_revenue ADD COLUMN IF NOT EXISTS lease_id uuid REFERENCES leases(id) ON DELETE RESTRICT;
ALTER TABLE monthly_revenue ADD COLUMN IF NOT EXISTS source_reference text;
ALTER TABLE monthly_revenue ADD COLUMN IF NOT EXISTS remark text NOT NULL DEFAULT '';
ALTER TABLE monthly_revenue ADD COLUMN IF NOT EXISTS import_batch_id uuid REFERENCES import_batches(id) ON DELETE RESTRICT;
ALTER TABLE monthly_revenue ADD COLUMN IF NOT EXISTS import_row_number integer;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS import_batch_id uuid REFERENCES import_batches(id) ON DELETE RESTRICT;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS import_row_number integer;

CREATE TABLE IF NOT EXISTS utility_meter_readings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  utility_system_id uuid NOT NULL REFERENCES utility_systems(id) ON DELETE RESTRICT,
  reading_date date NOT NULL,
  reading numeric(16,4) NOT NULL CHECK (reading >= 0),
  unit text NOT NULL CHECK (unit IN ('kWh','m3','RT','m3/h')),
  status text NOT NULL CHECK (status IN ('Normal','Active','Available','Offline')),
  import_batch_id uuid NOT NULL REFERENCES import_batches(id) ON DELETE RESTRICT,
  import_row_number integer NOT NULL CHECK (import_row_number >= 2),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (utility_system_id, reading_date),
  FOREIGN KEY (import_batch_id, import_row_number) REFERENCES import_rows(batch_id, row_number) ON DELETE RESTRICT
);
CREATE INDEX IF NOT EXISTS utility_meter_readings_date_idx ON utility_meter_readings(utility_system_id, reading_date DESC);

-- Service transaction requirements (not implemented as fake database guarantees):
-- 1. Authenticate/RBAC; lock scope revisions and the meter's entire reading range.
-- 2. Resolve global Space_ID to spaces.id, preserving original lease identities.
-- 3. Revalidate preview fingerprint, duplicates, contract dates and meter assignment.
-- 4. Insert batch + row snapshots, apply accepted rows, and append audit_log atomically.
-- 5. Use monthly_revenue.source='imported'; update only with explicit reviewed mode.
-- 6. A meter reference is globally assigned to a single space/kind by the service.
--    Cumulative power/water readings must be checked against both neighboring dates.
-- 7. Retain before/after snapshots; restrict direct DELETE/UPDATE grants on audit tables.
-- 8. No source files or credentials are stored by the demo. Production file retention
--    belongs in private object storage with an approved access/retention policy.
COMMIT;
