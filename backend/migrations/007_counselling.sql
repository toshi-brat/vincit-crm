-- MBBS counselling screener: closing-rank data, round playbook, product catalog extension. Idempotent.
BEGIN;

CREATE TABLE IF NOT EXISTS india_college_cutoffs (
  id SERIAL PRIMARY KEY,
  college_name VARCHAR(200) NOT NULL,
  college_type VARCHAR(30) NOT NULL,
  state VARCHAR(60),
  quota VARCHAR(30) NOT NULL,
  category VARCHAR(10) NOT NULL,
  round VARCHAR(20) NOT NULL,
  year INTEGER NOT NULL,
  closing_rank INTEGER,
  closing_score INTEGER,
  annual_fee VARCHAR(60),
  seats INTEGER,
  source_url TEXT,
  source_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_cutoffs_lookup ON india_college_cutoffs (category, quota, year, closing_rank);
CREATE INDEX IF NOT EXISTS ix_cutoffs_state ON india_college_cutoffs (state);

CREATE TABLE IF NOT EXISTS counselling_rounds_playbook (
  id SERIAL PRIMARY KEY,
  round_key VARCHAR(20) NOT NULL UNIQUE,
  round_label VARCHAR(60) NOT NULL,
  typical_window VARCHAR(40),
  what_happens TEXT NOT NULL,
  what_changes_template TEXT NOT NULL,
  order_index INTEGER NOT NULL DEFAULT 0
);

ALTER TABLE products ADD COLUMN IF NOT EXISTS kind VARCHAR(30) NOT NULL DEFAULT 'abroad_university';
ALTER TABLE products ADD COLUMN IF NOT EXISTS budget_min_lakh INTEGER;
ALTER TABLE products ADD COLUMN IF NOT EXISTS budget_max_lakh INTEGER;
ALTER TABLE products ADD COLUMN IF NOT EXISTS duration_months INTEGER;
ALTER TABLE products ADD COLUMN IF NOT EXISTS medium VARCHAR(60);
ALTER TABLE products ADD COLUMN IF NOT EXISTS fmge_pass_rate VARCHAR(20);
ALTER TABLE products ADD COLUMN IF NOT EXISTS nmc_recognized BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE products ADD COLUMN IF NOT EXISTS wdoms_listed BOOLEAN NOT NULL DEFAULT true;

COMMIT;
