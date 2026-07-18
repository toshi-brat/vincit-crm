-- Careers vertical: Age field. Idempotent.
BEGIN;

ALTER TABLE leads ADD COLUMN IF NOT EXISTS age VARCHAR(20);

COMMIT;
