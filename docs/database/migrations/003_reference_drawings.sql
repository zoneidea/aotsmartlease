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
