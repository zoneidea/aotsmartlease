# PostgreSQL database schema

## Purpose and target

This document describes a runnable PostgreSQL schema for the APIs in this repository and their production extension. It covers the floor plan, multi-floor locations, spaces, tenants, lease history, revenue, utilities, media, admin RBAC, navigation graph, and audit records.

The supplied architecture diagram specifies PostgreSQL with PgBouncer and point-in-time recovery. It does not specify PostGIS. This schema therefore uses PostgreSQL JSONB for geometry and coordinate-frame data without requiring a PostgreSQL extension. Geometry is stored in metres in the documented floor-local coordinate frame. Add PostGIS only after the target database image and spatial query requirements are confirmed.

The SQL targets PostgreSQL 13 or later and creates the dedicated `dmk_smartspace` schema. Use it as a baseline for a clean development database. It includes some additive statements and a lease backfill. For an existing deployment, compare its catalog with the baseline and prepare a versioned migration. Kubernetes, database users, PgBouncer, Redis, and object storage are provisioned separately.

## Current API coverage

### Merge / Split and signing history

Use `space_change_events` for the ordered operation, actor, reason, date, floor and revision. Use `space_change_members` for the before/after spaces, codes and geometry snapshots. The `spaces.lifecycle_status` column tracks active, merged and superseded identities. The global code index also covers retired identities. An exact restoration reactivates those rows and links the split to the previous merge with `restores_merge_id`.

`leases.space_id` continues to refer to the identity used at signing. Populate `space_code_at_signing` when creating a contract and keep it immutable. Store the signing geometry in `footprint_at_signing` when available. The DDL backfills older rows from their existing space codes. Verify legacy codes against the signed documents before migrating authoritative data.

Commit each operation in one transaction under a floor/revision lock. Check that the revision and every participant belong to the same floor, allocate globally unique IDs, write the participants and geometry, and mark source rows retired. Apply contract navigation through ordered events and snapshot geometry. A contract can have several current descendants. Keep original lease references unchanged on merge, split, restoration and undo. A production implementation should record undo as an audited operation and restrict update/delete access on event snapshots and signing fields.

The demo serves plan and insight fixtures and calculates stateless space-operation responses. It stores plan drafts and change history, tenants, and admin settings in the browser. The table below maps the demo's data and planned features to the proposed production schema.

| Current or planned API data | PostgreSQL tables |
| --- | --- |
| Floor plan document, blocks, and facilities | venues, buildings, levels, floor_plan_revisions, spaces, map_features, media_assets |
| Photos and logos | media_assets, space_media, zoning_media_defaults |
| Monthly revenue | monthly_revenue |
| Utility diagrams and readings | utility_systems |
| Lease history and current contracts | tenants, leases, media_assets |
| Lease deposits, invoices, and certificate validity | lease_security_deposits, lease_invoices, lease_compliance_records |
| Merge, Split, restoration, and space history | spaces.lifecycle_status, space_change_events, space_change_members, floor_plan_revisions |
| Signing ID and current descendants | leases.space_code_at_signing, leases.footprint_at_signing, spaces, space_change_events, space_change_members |
| Floor 2 empty plan | levels plus an empty draft floor_plan_revisions row when persisted |
| User roles and admin settings | app_users, roles, user_roles, admin_settings |
| Administration master data | role_permissions, zone_categories, expiry_alert_rules, terminals, buildings, levels |
| Future indoor routes and anchors | navigation_graphs, navigation_nodes, navigation_edges, localization_anchors |
| Audit trail | audit_log |
| Optional asynchronous PDF/report exports | report_jobs plus Redis queue and private object storage |

## Tenant and analytics projections

The new commercial mock routes use the existing model. Each row in the tenant directory projects `tenants`, `leases`, `spaces`, `levels`, `buildings`, and optional logo `media_assets`. Monthly rent is `leases.area_sqm × leases.rental_rate_per_sqm`. Days to expiry comes from `leases.ends_on` against the venue's Bangkok date. The workload can calculate these values on read.

The directory's photo catalog maps to `space_media`, `zoning_media_defaults`, and `media_assets`. For the production billing projection, join `lease_security_deposits` by lease, select the latest `lease_invoices` row by issuance date, and select the relevant `lease_compliance_records` entry with `kind = 'fire_safety'`. Serve each summary field only when its record exists. The fixture comes from `data/seed/lease-billing.json`. The current UI reads the mock summary without updating billing or compliance records.

Analytics uses lease amounts for exposure and weighted rates, `spaces` and the selected `floor_plan_revisions` for occupancy, `monthly_revenue` for recorded trends, and `space_change_events` / `space_change_members` for descendants of a signing code. The nullable `leases.min_guarantee_rate_per_sqm` column maps to `tenant.minGuaranteeRate` and represents THB per m². In production, aggregate recorded amounts for the requested portfolio and source the target from approved budgets or a configured portfolio target in `admin_settings`. Tenant mutations require a transaction covering the lease and applicable space status plus the audit record. [Mock contracts and calculations](../api/commercial-workspace.md)

## Runnable schema

For an existing database, backfill `buildings.terminal_id` and `spaces.zone_category_id` from their venue and legacy labels before requiring them for existing rows. The optional references allow the DDL to run with legacy records. Use the foreign keys to protect referenced terminals, buildings, levels, and zones. Check historical revision and space snapshots for zone or location references before deleting master records. Enforce that zones and terminals belong to the same venue as their related records and write `audit_log` in the mutation transaction. [Administration behavior](../ADMIN.md)

The executable DDL is also available as [postgresql-schema.sql](postgresql-schema.sql). In PowerShell, set `DATABASE_URL` through a secure environment or secret manager, then run:

```powershell
psql -d $env:DATABASE_URL -v ON_ERROR_STOP=1 -f docs/database/postgresql-schema.sql
```

Review the target database and take a verified backup before applying the schema outside a development environment.

```sql
BEGIN;

CREATE SCHEMA IF NOT EXISTS dmk_smartspace;
SET LOCAL search_path TO dmk_smartspace, public;

CREATE TABLE IF NOT EXISTS app_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id text UNIQUE,
  display_name text NOT NULL,
  email text NOT NULL,
  password_hash text,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'disabled', 'invited')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS app_users_email_lower_uq
  ON app_users (lower(email));

CREATE TABLE IF NOT EXISTS roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS user_roles (
  user_id uuid NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, role_id)
);

CREATE TABLE IF NOT EXISTS venues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  name text NOT NULL,
  timezone text NOT NULL DEFAULT 'Asia/Bangkok',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS buildings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES venues(id) ON DELETE RESTRICT,
  code text NOT NULL,
  name text NOT NULL,
  address text,
  latitude double precision,
  longitude double precision,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (venue_id, code),
  CHECK ((latitude IS NULL) = (longitude IS NULL)),
  CHECK (latitude IS NULL OR latitude BETWEEN -90 AND 90),
  CHECK (longitude IS NULL OR longitude BETWEEN -180 AND 180)
);

CREATE TABLE IF NOT EXISTS levels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id uuid NOT NULL REFERENCES buildings(id) ON DELETE RESTRICT,
  code text NOT NULL,
  name text NOT NULL,
  ordinal integer NOT NULL,
  elevation_m numeric(9,3),
  coordinate_frame jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive', 'survey_required')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (building_id, code),
  UNIQUE (building_id, ordinal),
  CHECK (jsonb_typeof(coordinate_frame) = 'object')
);

CREATE TABLE IF NOT EXISTS media_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id text,
  storage_provider text NOT NULL DEFAULT 'private_object_storage',
  object_key text,
  public_url text,
  file_name text NOT NULL,
  content_type text NOT NULL,
  size_bytes bigint,
  checksum_sha256 text,
  alt_text text,
  author text,
  source_url text,
  license_name text,
  license_url text,
  visibility text NOT NULL DEFAULT 'private'
    CHECK (visibility IN ('private', 'public')),
  created_by uuid REFERENCES app_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (size_bytes IS NULL OR size_bytes >= 0),
  CHECK (object_key IS NOT NULL OR public_url IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS media_assets_external_id_uq
  ON media_assets (external_id) WHERE external_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS floor_plan_revisions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level_id uuid NOT NULL REFERENCES levels(id) ON DELETE RESTRICT,
  revision_no integer NOT NULL,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'review', 'published', 'archived')),
  canvas_width numeric(12,3),
  canvas_height numeric(12,3),
  coordinate_unit text NOT NULL DEFAULT 'm'
    CHECK (coordinate_unit = 'm'),
  coordinate_frame jsonb NOT NULL,
  background_asset_id uuid REFERENCES media_assets(id) ON DELETE SET NULL,
  outline_geometry jsonb,
  source_document jsonb,
  change_note text NOT NULL DEFAULT '',
  created_by uuid REFERENCES app_users(id) ON DELETE SET NULL,
  reviewed_by uuid REFERENCES app_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  UNIQUE (level_id, revision_no),
  CHECK (canvas_width IS NULL OR canvas_width > 0),
  CHECK (canvas_height IS NULL OR canvas_height > 0),
  CHECK (jsonb_typeof(coordinate_frame) = 'object'),
  CHECK (outline_geometry IS NULL OR jsonb_typeof(outline_geometry) = 'object'),
  CHECK (source_document IS NULL OR jsonb_typeof(source_document) = 'object')
);
CREATE UNIQUE INDEX IF NOT EXISTS floor_plan_one_published_revision_per_level_uq
  ON floor_plan_revisions (level_id) WHERE status = 'published';
CREATE INDEX IF NOT EXISTS floor_plan_revisions_level_status_idx
  ON floor_plan_revisions (level_id, status, revision_no DESC);

CREATE TABLE IF NOT EXISTS spaces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level_id uuid NOT NULL REFERENCES levels(id) ON DELETE RESTRICT,
  source_id text,
  space_code text NOT NULL,
  name text NOT NULL,
  zoning text NOT NULL
    CHECK (zoning IN ('F&B', 'Retail', 'Service', 'Bank', 'Lounge', 'Others')),
  status text NOT NULL DEFAULT 'Vacant'
    CHECK (status IN ('Vacant', 'Occupied', 'On Process')),
  area_sqm numeric(12,3),
  entry_geometry jsonb,
  notes text NOT NULL DEFAULT '',
  tags jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (btrim(space_code) <> ''),
  CHECK (area_sqm IS NULL OR area_sqm > 0),
  CHECK (jsonb_typeof(tags) = 'array'),
  CHECK (entry_geometry IS NULL OR jsonb_typeof(entry_geometry) = 'object')
);
CREATE UNIQUE INDEX IF NOT EXISTS spaces_space_code_global_uq
  ON spaces (lower(btrim(space_code)));
CREATE UNIQUE INDEX IF NOT EXISTS spaces_source_id_per_level_uq
  ON spaces (level_id, source_id) WHERE source_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS map_features (
  revision_id uuid NOT NULL REFERENCES floor_plan_revisions(id) ON DELETE CASCADE,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  source_id text,
  feature_type text NOT NULL
    CHECK (feature_type IN ('space', 'facility', 'corridor', 'door', 'barrier', 'entrance', 'amenity', 'detail', 'other')),
  space_id uuid REFERENCES spaces(id) ON DELETE RESTRICT,
  name text NOT NULL DEFAULT '',
  geometry jsonb NOT NULL,
  properties jsonb NOT NULL DEFAULT '{}'::jsonb,
  style jsonb NOT NULL DEFAULT '{}'::jsonb,
  visible boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (revision_id, id),
  CHECK (jsonb_typeof(geometry) = 'object'),
  CHECK (jsonb_typeof(properties) = 'object'),
  CHECK (jsonb_typeof(style) = 'object'),
  CHECK ((feature_type = 'space' AND space_id IS NOT NULL) OR
         (feature_type <> 'space' AND space_id IS NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS map_features_source_id_per_revision_uq
  ON map_features (revision_id, source_id) WHERE source_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS map_features_space_per_revision_uq
  ON map_features (revision_id, space_id) WHERE space_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS map_features_type_revision_idx
  ON map_features (feature_type, revision_id);

CREATE TABLE IF NOT EXISTS tenants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id text UNIQUE,
  legal_name text NOT NULL,
  display_name text NOT NULL,
  contact_name text,
  phone text,
  email text,
  status text NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'inactive')),
  logo_asset_id uuid REFERENCES media_assets(id) ON DELETE SET NULL,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS leases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  external_id text UNIQUE,
  contract_number text NOT NULL UNIQUE,
  space_id uuid NOT NULL REFERENCES spaces(id) ON DELETE RESTRICT,
  tenant_id uuid NOT NULL REFERENCES tenants(id) ON DELETE RESTRICT,
  status text NOT NULL
    CHECK (status IN ('Active', 'Expiring', 'Pending', 'Expired')),
  starts_on date NOT NULL,
  ends_on date NOT NULL,
  area_sqm numeric(12,3) NOT NULL,
  rental_rate_per_sqm numeric(14,2) NOT NULL,
  currency char(3) NOT NULL DEFAULT 'THB',
  remark text NOT NULL DEFAULT '',
  contract_asset_id uuid REFERENCES media_assets(id) ON DELETE SET NULL,
  created_by uuid REFERENCES app_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_on >= starts_on),
  CHECK (area_sqm > 0),
  CHECK (rental_rate_per_sqm >= 0)
);
CREATE INDEX IF NOT EXISTS leases_space_dates_idx
  ON leases (space_id, starts_on DESC, ends_on DESC);
CREATE INDEX IF NOT EXISTS leases_tenant_dates_idx
  ON leases (tenant_id, starts_on DESC);

CREATE TABLE IF NOT EXISTS lease_security_deposits (
  lease_id uuid PRIMARY KEY REFERENCES leases(id) ON DELETE RESTRICT,
  months smallint NOT NULL CHECK (months > 0),
  status text NOT NULL CHECK (status IN ('Paid', 'Pending')),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS lease_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lease_id uuid NOT NULL REFERENCES leases(id) ON DELETE RESTRICT,
  invoice_number text NOT NULL UNIQUE,
  status text NOT NULL CHECK (status IN ('Open', 'Settled')),
  issued_on date NOT NULL
);
CREATE INDEX IF NOT EXISTS lease_invoices_recency_idx
  ON lease_invoices (lease_id, issued_on DESC, id DESC);

CREATE TABLE IF NOT EXISTS lease_compliance_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lease_id uuid NOT NULL REFERENCES leases(id) ON DELETE RESTRICT,
  kind text NOT NULL CHECK (length(btrim(kind)) > 0),
  valid_until date NOT NULL,
  asset_id uuid REFERENCES media_assets(id) ON DELETE SET NULL
);
CREATE INDEX IF NOT EXISTS lease_compliance_validity_idx
  ON lease_compliance_records (lease_id, kind, valid_until DESC);

ALTER TABLE spaces ADD COLUMN IF NOT EXISTS lifecycle_status text NOT NULL DEFAULT 'active'
  CHECK (lifecycle_status IN ('active', 'merged', 'superseded'));

ALTER TABLE leases ADD COLUMN IF NOT EXISTS space_code_at_signing text;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS footprint_at_signing jsonb;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS min_guarantee_rate_per_sqm numeric(14,2) CHECK (min_guarantee_rate_per_sqm >= 0);
UPDATE leases AS lease SET space_code_at_signing = space.space_code
FROM spaces AS space WHERE lease.space_id = space.id AND lease.space_code_at_signing IS NULL;
ALTER TABLE leases ALTER COLUMN space_code_at_signing SET NOT NULL;
CREATE INDEX IF NOT EXISTS leases_signing_space_code_idx ON leases (lower(btrim(space_code_at_signing)));

CREATE TABLE IF NOT EXISTS space_change_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level_id uuid NOT NULL REFERENCES levels(id) ON DELETE RESTRICT,
  revision_id uuid NOT NULL REFERENCES floor_plan_revisions(id) ON DELETE RESTRICT,
  event_no bigint NOT NULL CHECK (event_no > 0),
  kind text NOT NULL CHECK (kind IN ('merge', 'split')),
  actor_id uuid REFERENCES app_users(id) ON DELETE SET NULL,
  actor_display_name text NOT NULL,
  reason text NOT NULL CHECK (length(btrim(reason)) BETWEEN 1 AND 500),
  occurred_at timestamptz NOT NULL DEFAULT now(),
  restores_merge_id uuid REFERENCES space_change_events(id) ON DELETE RESTRICT,
  reverted_at timestamptz,
  UNIQUE (level_id, event_no)
);

CREATE TABLE IF NOT EXISTS space_change_members (
  event_id uuid NOT NULL REFERENCES space_change_events(id) ON DELETE RESTRICT,
  space_id uuid NOT NULL REFERENCES spaces(id) ON DELETE RESTRICT,
  direction text NOT NULL CHECK (direction IN ('before', 'after')),
  ordinal integer NOT NULL CHECK (ordinal > 0),
  space_code_snapshot text NOT NULL,
  footprint_snapshot jsonb NOT NULL CHECK (jsonb_typeof(footprint_snapshot) = 'object'),
  PRIMARY KEY (event_id, direction, space_id),
  UNIQUE (event_id, direction, ordinal)
);
CREATE INDEX IF NOT EXISTS space_change_members_space_idx ON space_change_members (space_id, event_id);
CREATE INDEX IF NOT EXISTS space_change_members_code_idx ON space_change_members (lower(btrim(space_code_snapshot)));

CREATE TABLE IF NOT EXISTS space_media (
  space_id uuid NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  asset_id uuid NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
  purpose text NOT NULL DEFAULT 'storefront'
    CHECK (purpose IN ('storefront', 'logo', 'document', 'other')),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (space_id, asset_id, purpose)
);

CREATE TABLE IF NOT EXISTS zoning_media_defaults (
  venue_id uuid NOT NULL REFERENCES venues(id) ON DELETE CASCADE,
  zoning text NOT NULL
    CHECK (zoning IN ('F&B', 'Retail', 'Service', 'Bank', 'Lounge', 'Others')),
  asset_id uuid NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
  purpose text NOT NULL DEFAULT 'storefront',
  PRIMARY KEY (venue_id, zoning, purpose)
);

CREATE TABLE IF NOT EXISTS monthly_revenue (
  space_id uuid NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  period date NOT NULL,
  amount numeric(14,2) NOT NULL,
  currency char(3) NOT NULL DEFAULT 'THB',
  source text NOT NULL DEFAULT 'reported',
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (space_id, period, source),
  CHECK (EXTRACT(DAY FROM period) = 1),
  CHECK (amount >= 0)
);
CREATE INDEX IF NOT EXISTS monthly_revenue_period_idx
  ON monthly_revenue (period DESC);

CREATE TABLE IF NOT EXISTS utility_systems (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  space_id uuid NOT NULL REFERENCES spaces(id) ON DELETE CASCADE,
  kind text NOT NULL
    CHECK (kind IN ('power', 'water', 'cooling', 'exhaust')),
  name text NOT NULL,
  reference text NOT NULL,
  reading numeric(16,3),
  unit text,
  status text NOT NULL DEFAULT 'Normal'
    CHECK (status IN ('Normal', 'Active', 'Available', 'Offline')),
  layout_width_m numeric(10,3),
  layout_length_m numeric(10,3),
  diagram_route jsonb NOT NULL DEFAULT '[]'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (space_id, reference),
  CHECK (reading IS NULL OR reading >= 0),
  CHECK (layout_width_m IS NULL OR layout_width_m > 0),
  CHECK (layout_length_m IS NULL OR layout_length_m > 0),
  CHECK (jsonb_typeof(diagram_route) = 'array')
);

CREATE TABLE IF NOT EXISTS navigation_graphs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  building_id uuid NOT NULL REFERENCES buildings(id) ON DELETE RESTRICT,
  version_no integer NOT NULL,
  status text NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'review', 'published', 'archived')),
  change_note text NOT NULL DEFAULT '',
  created_by uuid REFERENCES app_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  published_at timestamptz,
  UNIQUE (building_id, version_no)
);
CREATE UNIQUE INDEX IF NOT EXISTS navigation_graph_one_published_version_uq
  ON navigation_graphs (building_id) WHERE status = 'published';

CREATE TABLE IF NOT EXISTS navigation_nodes (
  graph_id uuid NOT NULL REFERENCES navigation_graphs(id) ON DELETE CASCADE,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  level_id uuid NOT NULL REFERENCES levels(id) ON DELETE RESTRICT,
  node_type text NOT NULL
    CHECK (node_type IN ('junction', 'waypoint', 'entrance', 'destination', 'connector_landing', 'anchor')),
  x_m numeric(12,4) NOT NULL,
  y_m numeric(12,4) NOT NULL,
  z_m numeric(12,4),
  name text NOT NULL DEFAULT '',
  properties jsonb NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (graph_id, id),
  CHECK (jsonb_typeof(properties) = 'object')
);
CREATE INDEX IF NOT EXISTS navigation_nodes_level_idx
  ON navigation_nodes (level_id, graph_id);

CREATE TABLE IF NOT EXISTS navigation_edges (
  graph_id uuid NOT NULL REFERENCES navigation_graphs(id) ON DELETE CASCADE,
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  from_node_id uuid NOT NULL,
  to_node_id uuid NOT NULL,
  edge_type text NOT NULL DEFAULT 'walkway'
    CHECK (edge_type IN ('walkway', 'door', 'stairs', 'elevator', 'escalator', 'ramp', 'connector', 'other')),
  geometry jsonb NOT NULL,
  length_m numeric(12,3),
  bidirectional boolean NOT NULL DEFAULT true,
  accessible boolean NOT NULL DEFAULT true,
  width_m numeric(8,3),
  slope numeric(8,5),
  status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'closed', 'restricted', 'maintenance')),
  properties jsonb NOT NULL DEFAULT '{}'::jsonb,
  PRIMARY KEY (graph_id, id),
  FOREIGN KEY (graph_id, from_node_id) REFERENCES navigation_nodes(graph_id, id) ON DELETE CASCADE,
  FOREIGN KEY (graph_id, to_node_id) REFERENCES navigation_nodes(graph_id, id) ON DELETE CASCADE,
  CHECK (from_node_id <> to_node_id),
  CHECK (jsonb_typeof(geometry) = 'object'),
  CHECK (length_m IS NULL OR length_m > 0),
  CHECK (width_m IS NULL OR width_m > 0),
  CHECK (jsonb_typeof(properties) = 'object')
);
CREATE INDEX IF NOT EXISTS navigation_edges_from_idx
  ON navigation_edges (graph_id, from_node_id);
CREATE INDEX IF NOT EXISTS navigation_edges_to_idx
  ON navigation_edges (graph_id, to_node_id);

CREATE TABLE IF NOT EXISTS localization_anchors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level_id uuid NOT NULL REFERENCES levels(id) ON DELETE RESTRICT,
  revision_id uuid REFERENCES floor_plan_revisions(id) ON DELETE SET NULL,
  source_id text,
  method text NOT NULL
    CHECK (method IN ('qr', 'image_target', 'ble', 'wifi_rtt', 'uwb', 'visual', 'manual')),
  x_m numeric(12,4) NOT NULL,
  y_m numeric(12,4) NOT NULL,
  z_m numeric(12,4),
  yaw_deg numeric(9,4),
  marker_asset_id uuid REFERENCES media_assets(id) ON DELETE SET NULL,
  marker_width_m numeric(8,4),
  accuracy_m numeric(8,4),
  status text NOT NULL DEFAULT 'survey_required'
    CHECK (status IN ('active', 'inactive', 'survey_required')),
  install_description text NOT NULL DEFAULT '',
  verified_by uuid REFERENCES app_users(id) ON DELETE SET NULL,
  verified_at timestamptz,
  properties jsonb NOT NULL DEFAULT '{}'::jsonb,
  UNIQUE (level_id, source_id),
  CHECK (marker_width_m IS NULL OR marker_width_m > 0),
  CHECK (accuracy_m IS NULL OR accuracy_m > 0),
  CHECK (jsonb_typeof(properties) = 'object')
);

CREATE TABLE IF NOT EXISTS admin_settings (
  setting_key text PRIMARY KEY,
  value jsonb NOT NULL,
  updated_by uuid REFERENCES app_users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES app_users(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  request_id text,
  old_values jsonb,
  new_values jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (old_values IS NULL OR jsonb_typeof(old_values) = 'object'),
  CHECK (new_values IS NULL OR jsonb_typeof(new_values) = 'object')
);
CREATE INDEX IF NOT EXISTS audit_log_entity_created_idx
  ON audit_log (entity_type, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS audit_log_actor_created_idx
  ON audit_log (actor_id, created_at DESC);

CREATE TABLE IF NOT EXISTS report_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requested_by uuid REFERENCES app_users(id) ON DELETE SET NULL,
  report_type text NOT NULL,
  status text NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'running', 'succeeded', 'failed', 'cancelled')),
  parameters jsonb NOT NULL DEFAULT '{}'::jsonb,
  result_asset_id uuid REFERENCES media_assets(id) ON DELETE SET NULL,
  error_message text,
  attempts integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  completed_at timestamptz,
  CHECK (jsonb_typeof(parameters) = 'object'),
  CHECK (attempts >= 0)
);
CREATE INDEX IF NOT EXISTS report_jobs_status_created_idx
  ON report_jobs (status, created_at);

INSERT INTO roles (code, name, description)
VALUES
  ('admin', 'Administrator', 'Workspace configuration and user administration'),
  ('editor', 'Editor', 'Floor plan and commercial record editing'),
  ('viewer', 'Viewer', 'Read-only access to permitted workspace data')
ON CONFLICT (code) DO NOTHING;

-- Master configuration for administrative modules.
CREATE TABLE IF NOT EXISTS terminals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES venues(id) ON DELETE RESTRICT,
  code text NOT NULL,
  name text NOT NULL,
  UNIQUE (venue_id, code)
);
CREATE UNIQUE INDEX IF NOT EXISTS terminals_venue_name_uq ON terminals (venue_id, lower(btrim(name)));
ALTER TABLE buildings ADD COLUMN IF NOT EXISTS terminal_id uuid REFERENCES terminals(id) ON DELETE RESTRICT;
ALTER TABLE user_roles ADD COLUMN IF NOT EXISTS scope_label text;

CREATE TABLE IF NOT EXISTS role_permissions (
  role_id uuid NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
  module_key text NOT NULL CHECK (module_key IN ('editor', 'viewer', 'tenants', 'reports', 'admin')),
  can_view boolean NOT NULL DEFAULT false,
  can_edit boolean NOT NULL DEFAULT false,
  can_publish boolean NOT NULL DEFAULT false,
  can_delete_export boolean NOT NULL DEFAULT false,
  PRIMARY KEY (role_id, module_key)
);

CREATE TABLE IF NOT EXISTS zone_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES venues(id) ON DELETE RESTRICT,
  name text NOT NULL CHECK (length(btrim(name)) BETWEEN 1 AND 80),
  fill_color text NOT NULL CHECK (fill_color ~ '^#[0-9a-fA-F]{6}$'),
  border_color text NOT NULL CHECK (border_color ~ '^#[0-9a-fA-F]{6}$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS zone_categories_venue_name_uq ON zone_categories (venue_id, lower(btrim(name)));
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS zone_category_id uuid REFERENCES zone_categories(id) ON DELETE RESTRICT;
ALTER TABLE spaces DROP CONSTRAINT IF EXISTS spaces_zoning_check;
ALTER TABLE zoning_media_defaults DROP CONSTRAINT IF EXISTS zoning_media_defaults_zoning_check;

CREATE TABLE IF NOT EXISTS expiry_alert_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  venue_id uuid NOT NULL REFERENCES venues(id) ON DELETE RESTRICT,
  label text NOT NULL,
  threshold_days integer NOT NULL CHECK (threshold_days BETWEEN 1 AND 365),
  highlight_color text NOT NULL CHECK (highlight_color ~ '^#[0-9a-fA-F]{6}$'),
  notification_channel text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (venue_id, threshold_days)
);

COMMIT;

-- Editor revision upgrade, kept in sync with migrations/002_editor_revisions.sql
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

-- Reference drawing upgrade, kept in sync with migrations/003_reference_drawings.sql
-- Additive reference-image provenance; never changes space IDs or signed contracts.
BEGIN;
SET LOCAL search_path TO dmk_smartspace, public;
ALTER TABLE media_assets ADD COLUMN IF NOT EXISTS pixel_width integer CHECK(pixel_width > 0);
ALTER TABLE media_assets ADD COLUMN IF NOT EXISTS pixel_height integer CHECK(pixel_height > 0);
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS drawing_code text;
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS drawing_area_sqm numeric(14,4) CHECK(drawing_area_sqm >= 0);
ALTER TABLE spaces ADD COLUMN IF NOT EXISTS source_drawing_asset_id uuid REFERENCES media_assets(id) ON DELETE RESTRICT;
-- A drawing code is not a globally unique Space ID. Preserve duplicate printed codes across drawings.
CREATE INDEX IF NOT EXISTS spaces_drawing_code_idx ON spaces(drawing_code);
CREATE TABLE IF NOT EXISTS plan_reference_panels (
 scope_id uuid NOT NULL REFERENCES plan_scopes(id) ON DELETE RESTRICT,
 panel_key text NOT NULL,
 asset_id uuid NOT NULL REFERENCES media_assets(id) ON DELETE RESTRICT,
 x_plan_units numeric NOT NULL, y_plan_units numeric NOT NULL,
 width_plan_units numeric NOT NULL CHECK(width_plan_units > 0),
 height_plan_units numeric NOT NULL CHECK(height_plan_units > 0),
 calibration_status text NOT NULL DEFAULT 'unverified' CHECK(calibration_status IN ('unverified','verified')),
 notes text NOT NULL DEFAULT '',
 PRIMARY KEY(scope_id,panel_key)
);
INSERT INTO schema_migrations(version) VALUES('003_reference_drawings') ON CONFLICT DO NOTHING;
COMMIT;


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


-- Proposed production extension; the browser DEMO does not execute SQL.
BEGIN;
SET LOCAL search_path TO dmk_smartspace, public;
ALTER TABLE leases ADD COLUMN IF NOT EXISTS ptax_monthly_thb numeric(14,2) CHECK (ptax_monthly_thb >= 0);
ALTER TABLE leases ADD COLUMN IF NOT EXISTS tsc_monthly_thb numeric(14,2) CHECK (tsc_monthly_thb >= 0);
ALTER TABLE leases ADD COLUMN IF NOT EXISTS revenue_share_pct numeric(5,2) CHECK (revenue_share_pct BETWEEN 0 AND 100);
ALTER TABLE leases ADD COLUMN IF NOT EXISTS concession_rule text CHECK (concession_rule IN ('fixed-only','max-share-minimum','share-only','minimum-only'));
ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS actor_label text;
ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS actor_ip inet;
ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS module_key text;
CREATE INDEX IF NOT EXISTS audit_log_module_created_idx ON audit_log(module_key,created_at DESC);
-- NULL financial inputs mean unknown; do not backfill with zero or inferred rates.
-- Monthly charges are signed THB/month amounts, not statutory percentage defaults.
-- Current terms support estimates only. Historical invoices need immutable line
-- items/effective terms in the real service; never recalculate past invoices from
-- an edited lease. Reported monthly_revenue and frozen snapshots stay unchanged.
-- Existing tables provide occupancy, meter history, import results and lineage.
-- Derived KPIs need no duplicate dashboard/report tables. Preserve original lease
-- IDs and signing snapshots through Merge/Split and avoid double-counting sources.
-- Report view/export requests append audit records with authenticated actor/IP in
-- production. Client Demo Admin records are not proof of 90-day secure retention.
COMMIT;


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
```

## Seed and migration notes

1. Insert a venue, building, and levels for Terminal 2 Floor 1 and Floor 2. Give each row a UUID and keep codes terminal-2, floor-1, and floor-2 as external identifiers during migration.
2. Create a published Floor 1 revision using surveyed geometry and the correct background asset. Import the existing 14 demo blocks only as demo records unless their dimensions and coordinates have been verified.
3. Create a draft Floor 2 revision with an empty feature collection and its own coordinate frame. Empty floor content must not be represented by copying Floor 1 features.
4. Map each old block ID and spaceCode to a UUID in spaces. Keep the block ID in source_id. Resolve duplicate space codes across all buildings and floors before loading data or applying the global unique index to existing rows. The index compares codes case-insensitively after trimming spaces.
5. Convert canvas geometry to metres only after verifying calibration and alignment. Store the transform and source revision. Do not infer survey accuracy from image pixel dimensions.
6. Import each tenant once. Convert each current or historical contract to a lease row linked to a tenant and space.
7. Store revenue by space and first day of month. Store each utility-system diagram route as normalized points until a surveyed physical route is available.
8. Upload image and document bytes to private object storage. Insert metadata and object keys into media_assets.
9. Treat report_jobs as PostgreSQL job state. Redis queue messages are transient delivery signals and should carry the job UUID, not duplicate business data.

## Mock-to-database boundary

- Floor plan revisions and their map_features are the source for geometry.
- spaces are stable business identities. map_features connect a particular revision's geometry to a space.
- leases provide both the current contract and historical lease records. Select the applicable lease by status and dates rather than storing a duplicate lease-history snapshot.
- monthly_revenue and utility_systems back the current insight response.
- Media bytes belong in object storage. PostgreSQL stores ownership, rights, URLs or object keys, and metadata.
- Redis is not a source of truth and has no required relational tables.
- app_users and roles are application RBAC tables. They do not replace the identity provider or Kubernetes service accounts.

## Operational requirements not covered by DDL

Create a least-privilege application database role separately from schema migrations. Configure TLS, PgBouncer pool sizing, backups, PITR, restore tests, monitoring, and credential rotation. Run migrations from a controlled deployment job. Do not run this schema block against production without first reviewing the target database and migration policy.

Foreign keys in this baseline enforce row existence. The production service also needs same-floor checks for map features, space-change events, revisions, and their participant spaces. Signing references and saved event snapshots need enforced immutability. Validate these constraints and the complete DDL on a disposable PostgreSQL instance before rollout.

## Editor revision upgrade (14 December 2026)

The executable baseline now includes [migration 002](migrations/002_editor_revisions.sql). Existing deployments apply only this migration after a backup; new disposable databases can use the complete baseline. The migration adds plan areas/scopes, drafts, publications, revision geometry, permanent code reservations, lease-space assignments, idempotency receipts and occupancy snapshots. No database was connected or migrated in this task. See [Editor data dictionary and migration rules](editor-data-model.md).

The previous one-published-revision-per-level index is replaced by immutable publication events selected by effective date and publication time per scope. Pier/Bus Gate scopes share their proposed level rather than creating duplicate floors. Level assignments are DEMO assumptions. Geometry columns remain metre-based; source_document preserves the original plan-unit payload explicitly tagged as such. Signing footprint may remain NULL for legacy records whose signing geometry cannot be verified.

## Reference drawing metadata

The baseline includes [migration 003](migrations/003_reference_drawings.sql): source media pixel dimensions, optional printed code/area/source-asset FK on spaces and plan_reference_panels keyed by scope/panel. Printed codes need not be globally unique. Image-pixel placements are marked unverified and must not be treated as surveyed coordinates. [Mapping, seed and compatibility](../REFERENCE_PLANS.md). No signing or historical rows are rewritten by this migration.


## Confirmed Data Import

See [Data Import model](data-import-model.md) and [migration 004](migrations/004_data_import.sql). Import batches and row snapshots retain provenance and before/after values. Runtime remains browser-local; this DDL has not been executed. Monthly revenue source selection must replace the matching DEMO allocation rather than sum two sources. Utility reading history is separate from optional surveyed diagrams.


## Report catalog and explicit financial terms

[Migration 005](migrations/005_report_financial_terms.sql) adds nullable signed monthly PTAX/TSC amounts, revenue share percentage and per-contract concession rule. Audit actor label, optional trusted IP and module support the report projection. [Field mapping and calculation limits](report-data-model.md). Current estimates do not restate historical invoices; no database SQL was executed.


## Tenant / lease workflow upgrade

[Migration 006](migrations/006_lease_workflows.sql) adds renewal relationships, party signing snapshots, deposit amount/fractional months, per-lease alert preferences, PDF versions and idempotency receipts. Existing tenant contact/profile, signing assignment, media and audit tables are reused. [Complete mapping and transaction rules](lease-data-model.md). Future Scheduled is derived from dates, not a new persisted enum value. No SQL was executed.


## Admin scope and email configuration upgrade

[Migration 007](migrations/007_admin_access_email.sql) extends role permissions to Dashboard and Imports, explicit role/user report and dataset scopes, structured terminal/building/plan-scope access, expiry email templates/schedules/recipients and a proposed production outbox. [Field mapping, compatibility and required transaction checks](admin-data-model.md). Mock tests do not send emails, enqueue jobs or execute SQL.
