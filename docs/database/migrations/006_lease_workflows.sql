-- Proposed production migration. NOT executed by the browser-local DEMO.
-- Apply after baseline + 002-005. New databases can use the complete baseline.
BEGIN;
SET LOCAL search_path TO dmk_smartspace, public;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS renewed_from_id uuid REFERENCES leases(id) ON DELETE RESTRICT;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS renewal_root_id uuid REFERENCES leases(id) ON DELETE RESTRICT;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS renewal_reason text;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS signing_legal_name text;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS signing_shop_name text;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS expiry_alert_inherit boolean NOT NULL DEFAULT true;
CREATE UNIQUE INDEX IF NOT EXISTS leases_one_successor_idx ON leases(renewed_from_id) WHERE renewed_from_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS leases_renewal_root_idx ON leases(renewal_root_id, starts_on);
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname='lease_renewal_not_self' AND conrelid='leases'::regclass) THEN
    ALTER TABLE leases ADD CONSTRAINT lease_renewal_not_self CHECK (renewed_from_id IS NULL OR renewed_from_id <> id);
  END IF;
END $$;

ALTER TABLE lease_security_deposits ALTER COLUMN months TYPE numeric(5,2);
ALTER TABLE lease_security_deposits DROP CONSTRAINT IF EXISTS lease_security_deposits_months_check;
ALTER TABLE lease_security_deposits ADD CONSTRAINT lease_security_deposits_months_check CHECK (months BETWEEN 0 AND 60);
ALTER TABLE lease_security_deposits ADD COLUMN IF NOT EXISTS amount_thb numeric(14,2) CHECK (amount_thb >= 0);
-- NULL legacy amount means unknown; never backfill from an unverified rent basis.
CREATE TABLE IF NOT EXISTS lease_alert_days (
  lease_id uuid NOT NULL REFERENCES leases(id) ON DELETE RESTRICT,
  days_before integer NOT NULL CHECK (days_before BETWEEN 1 AND 365),
  PRIMARY KEY (lease_id, days_before)
);
CREATE TABLE IF NOT EXISTS lease_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id text UNIQUE,
  lease_id uuid NOT NULL REFERENCES leases(id) ON DELETE RESTRICT,
  asset_id uuid NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
  document_kind text NOT NULL CHECK (document_kind IN ('lease','renewal','addendum')),
  page_count integer NOT NULL CHECK (page_count BETWEEN 1 AND 200),
  supersedes_document_id uuid REFERENCES lease_documents(id) ON DELETE RESTRICT,
  uploaded_by uuid REFERENCES app_users(id) ON DELETE RESTRICT,
  uploaded_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS lease_documents_lease_idx ON lease_documents(lease_id, uploaded_at DESC);
CREATE TABLE IF NOT EXISTS lease_command_receipts (
  operation_id text PRIMARY KEY,
  action text NOT NULL CHECK (action IN ('create','update','renew')),
  lease_id uuid NOT NULL REFERENCES leases(id) ON DELETE RESTRICT,
  source_lease_id uuid REFERENCES leases(id) ON DELETE RESTRICT,
  actor_id uuid NOT NULL REFERENCES app_users(id) ON DELETE RESTRICT,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 1000),
  request_hash text NOT NULL CHECK (request_hash ~ '^[a-f0-9]{64}$'),
  before_snapshot jsonb,
  after_snapshot jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- Existing tenants.contact_name/phone/email/logo_asset_id store the mutable profile.
-- Existing lease_space_assignments/signing_footprint retain original Space IDs and
-- shapes; existing space-change participants resolve current descendants.
-- In one authenticated API transaction: lock all current descendant spaces and
-- affected leases, validate date overlap INCLUDING scheduled terms, ensure a
-- renewal starts after its predecessor, is related to its original spaces, and
-- has no renewal cycle. Capture immutable party/geometry snapshots at signing.
-- Preserve old lease rows, PDF versions and imported accounting references.
-- Enforce same-lease document supersession, checksum, MIME, <=20 MB, private asset
-- permissions and malware scanning in the real upload pipeline. No verification
-- status is inferred from a filename or user-selected document kind.
-- Protect command receipts, signing snapshots and document versions against
-- update/delete by the application role. Existing legacy rows may lack snapshots.
-- Effective phase is derived at Asia/Bangkok business date: ended => Expired;
-- future Active/Expiring or renewal => Scheduled; standalone Pending => pipeline.
-- Production jobs/events invalidate caches and append authenticated audit records.
COMMIT;
