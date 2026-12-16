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
