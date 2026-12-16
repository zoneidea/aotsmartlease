-- Additive upgrade after postgresql-schema.sql baseline. No production execution by this repository.
BEGIN;
SET LOCAL search_path TO dmk_smartspace, public;
CREATE TABLE IF NOT EXISTS schema_migrations(version text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS plan_areas (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), external_id text NOT NULL UNIQUE,
 level_id uuid NOT NULL REFERENCES levels(id) ON DELETE RESTRICT,
 name text NOT NULL, survey_status text NOT NULL DEFAULT 'survey_required'
 CHECK(survey_status IN ('survey_required','verified')), notes text NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS plan_scopes (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), external_id text NOT NULL UNIQUE,
 level_id uuid NOT NULL REFERENCES levels(id) ON DELETE RESTRICT,
 area_id uuid UNIQUE REFERENCES plan_areas(id) ON DELETE RESTRICT,
 source_building text NOT NULL, source_floor text NOT NULL,
 UNIQUE(source_building,source_floor)
);
CREATE UNIQUE INDEX IF NOT EXISTS plan_scopes_main_level_uq ON plan_scopes(level_id) WHERE area_id IS NULL;
INSERT INTO plan_scopes(external_id,level_id,source_building,source_floor)
 SELECT 'legacy-level-'||l.id,l.id,b.name,l.name FROM levels l JOIN buildings b ON b.id=l.building_id
 ON CONFLICT DO NOTHING;
ALTER TABLE floor_plan_revisions ADD COLUMN IF NOT EXISTS scope_id uuid REFERENCES plan_scopes(id) ON DELETE RESTRICT;
UPDATE floor_plan_revisions r SET scope_id=s.id FROM plan_scopes s WHERE r.scope_id IS NULL AND r.level_id=s.level_id AND s.area_id IS NULL;
ALTER TABLE floor_plan_revisions ADD COLUMN IF NOT EXISTS boundary_geometry jsonb;
ALTER TABLE floor_plan_revisions ADD COLUMN IF NOT EXISTS effective_on date;
-- Areas are plan scopes within a level, not fictitious additional buildings or levels.
ALTER TABLE floor_plan_revisions DROP CONSTRAINT IF EXISTS floor_plan_revisions_level_id_revision_no_key;
CREATE UNIQUE INDEX IF NOT EXISTS floor_plan_scope_revision_uq ON floor_plan_revisions(scope_id,revision_no);
DROP INDEX IF EXISTS floor_plan_one_published_revision_per_level_uq;
CREATE TABLE IF NOT EXISTS plan_publications (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), scope_id uuid NOT NULL REFERENCES plan_scopes(id) ON DELETE RESTRICT,
 revision_id uuid NOT NULL REFERENCES floor_plan_revisions(id) ON DELETE RESTRICT,
 effective_on date NOT NULL, published_at timestamptz NOT NULL DEFAULT now(),
 actor_id uuid REFERENCES app_users(id) ON DELETE RESTRICT, reason text NOT NULL CHECK(btrim(reason)<>''),
 UNIQUE(scope_id,revision_id)
);
CREATE INDEX IF NOT EXISTS publications_effective_idx ON plan_publications(scope_id,effective_on DESC,published_at DESC);
CREATE TABLE IF NOT EXISTS plan_drafts (
 scope_id uuid PRIMARY KEY REFERENCES plan_scopes(id) ON DELETE RESTRICT,
 revision_no bigint NOT NULL DEFAULT 0 CHECK(revision_no>=0),
 base_revision_id uuid REFERENCES floor_plan_revisions(id) ON DELETE RESTRICT,
 document jsonb NOT NULL CHECK(jsonb_typeof(document)='object'),
 schema_version integer NOT NULL DEFAULT 2, updated_at timestamptz NOT NULL DEFAULT now(),
 updated_by uuid REFERENCES app_users(id) ON DELETE RESTRICT
);
ALTER TABLE spaces DROP CONSTRAINT IF EXISTS spaces_lifecycle_status_check;
ALTER TABLE spaces ADD CONSTRAINT spaces_lifecycle_status_check CHECK(lifecycle_status IN ('active','merged','superseded','retired'));
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS usage_kind text NOT NULL DEFAULT 'rentable'
 CHECK(usage_kind IN ('rentable','common','closed'));
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS rentable_area_sqm numeric(14,4) CHECK(rentable_area_sqm>=0);
CREATE TABLE IF NOT EXISTS space_code_reservations (
 code_key text PRIMARY KEY CHECK(code_key=lower(btrim(code_key)) AND code_key<>''),
 space_id uuid NOT NULL REFERENCES spaces(id) ON DELETE RESTRICT,
 reserved_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO space_code_reservations(code_key,space_id) SELECT lower(btrim(space_code)),id FROM spaces ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS space_revision_geometry (
 revision_id uuid NOT NULL REFERENCES floor_plan_revisions(id) ON DELETE RESTRICT,
 space_id uuid NOT NULL REFERENCES spaces(id) ON DELETE RESTRICT,
 geometry jsonb NOT NULL CHECK(jsonb_typeof(geometry)='object'),
 measured_area_sqm numeric(14,4) NOT NULL CHECK(measured_area_sqm>0),
 rentable_area_sqm numeric(14,4) CHECK(rentable_area_sqm>=0),
 usage_kind text NOT NULL CHECK(usage_kind IN ('rentable','common','closed')),
 PRIMARY KEY(revision_id,space_id)
);
CREATE TABLE IF NOT EXISTS lease_space_assignments (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), lease_id uuid NOT NULL REFERENCES leases(id) ON DELETE RESTRICT,
 space_id uuid NOT NULL REFERENCES spaces(id) ON DELETE RESTRICT,
 starts_on date NOT NULL, ends_on date, space_code_at_signing text NOT NULL,
 footprint_at_signing jsonb, contract_area_sqm numeric(14,4) CHECK(contract_area_sqm>0),
 CHECK(ends_on IS NULL OR ends_on>=starts_on),UNIQUE(lease_id,space_id,starts_on)
);
INSERT INTO lease_space_assignments(lease_id,space_id,starts_on,ends_on,space_code_at_signing,footprint_at_signing,contract_area_sqm)
 SELECT l.id,l.space_id,l.starts_on,l.ends_on,coalesce(l.space_code_at_signing,s.space_code),l.footprint_at_signing,l.area_sqm
 FROM leases l JOIN spaces s ON s.id=l.space_id ON CONFLICT DO NOTHING;
CREATE INDEX IF NOT EXISTS lease_space_dates_idx ON lease_space_assignments(space_id,starts_on,ends_on);
ALTER TABLE leases ADD COLUMN IF NOT EXISTS opening_status text CHECK(opening_status IN ('open','not-open'));
CREATE UNIQUE INDEX IF NOT EXISTS leases_contract_normalized_uq ON leases(lower(btrim(contract_number)));
CREATE TABLE IF NOT EXISTS plan_command_receipts (
 scope_id uuid NOT NULL REFERENCES plan_scopes(id) ON DELETE RESTRICT,
 operation_id text NOT NULL, request_hash text NOT NULL,response jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(scope_id,operation_id)
);
CREATE TABLE IF NOT EXISTS occupancy_snapshots (
 scope_id uuid NOT NULL REFERENCES plan_scopes(id) ON DELETE RESTRICT,
 period date NOT NULL CHECK(extract(day FROM period)=1),
 revision_id uuid REFERENCES floor_plan_revisions(id) ON DELETE RESTRICT,
 rentable_units integer NOT NULL CHECK(rentable_units>=0), occupied_units integer NOT NULL CHECK(occupied_units BETWEEN 0 AND rentable_units),
 vacant_units integer NOT NULL CHECK(vacant_units>=0),rentable_sqm numeric(14,4) NOT NULL CHECK(rentable_sqm>=0),
 occupied_sqm numeric(14,4) NOT NULL CHECK(occupied_sqm BETWEEN 0 AND rentable_sqm),vacant_sqm numeric(14,4) NOT NULL CHECK(vacant_sqm>=0),
 source text NOT NULL, billed_thb numeric(16,2) CHECK(billed_thb>=0), paid_thb numeric(16,2) CHECK(paid_thb>=0), sales_thb numeric(16,2) CHECK(sales_thb>=0),
 space_states jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(space_states)='array'),contract_ids jsonb NOT NULL DEFAULT '[]'::jsonb CHECK(jsonb_typeof(contract_ids)='array'), PRIMARY KEY(scope_id,period)
);
CREATE OR REPLACE FUNCTION reject_immutable_change() RETURNS trigger LANGUAGE plpgsql AS $$
 BEGIN RAISE EXCEPTION 'Immutable history cannot be updated or deleted'; END; $$;
DO $$ DECLARE t text; BEGIN
 FOREACH t IN ARRAY ARRAY['plan_publications','space_revision_geometry','space_code_reservations'] LOOP
  IF NOT EXISTS(SELECT 1 FROM pg_trigger WHERE tgname=t||'_immutable') THEN
   EXECUTE format('CREATE TRIGGER %I BEFORE UPDATE OR DELETE ON %I FOR EACH ROW EXECUTE FUNCTION reject_immutable_change()',t||'_immutable',t);
  END IF;
 END LOOP;
END $$;
CREATE OR REPLACE FUNCTION protect_published_revision() RETURNS trigger LANGUAGE plpgsql AS $$
 BEGIN IF OLD.status='published' OR EXISTS(SELECT 1 FROM plan_publications WHERE revision_id=OLD.id)
 THEN RAISE EXCEPTION 'Published revision is immutable; create a new revision'; END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF; END; $$;
DROP TRIGGER IF EXISTS published_revision_immutable ON floor_plan_revisions;
CREATE TRIGGER published_revision_immutable BEFORE UPDATE OR DELETE ON floor_plan_revisions FOR EACH ROW EXECUTE FUNCTION protect_published_revision();
CREATE OR REPLACE FUNCTION protect_assignment_signing() RETURNS trigger LANGUAGE plpgsql AS $$
 BEGIN IF TG_OP='DELETE' OR ROW(OLD.lease_id,OLD.space_id,OLD.space_code_at_signing,OLD.footprint_at_signing,OLD.contract_area_sqm,OLD.starts_on)
 IS DISTINCT FROM ROW(NEW.lease_id,NEW.space_id,NEW.space_code_at_signing,NEW.footprint_at_signing,NEW.contract_area_sqm,NEW.starts_on)
 THEN RAISE EXCEPTION 'Signing assignment is immutable; record an amendment'; END IF; RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS assignment_signing_immutable ON lease_space_assignments;
CREATE TRIGGER assignment_signing_immutable BEFORE UPDATE OR DELETE ON lease_space_assignments FOR EACH ROW EXECUTE FUNCTION protect_assignment_signing();
INSERT INTO schema_migrations(version) VALUES('002_editor_revisions') ON CONFLICT DO NOTHING;
COMMIT;
