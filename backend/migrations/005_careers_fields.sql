-- Careers vertical lead fields: Experience, Qualification, Profile. Idempotent.
BEGIN;

ALTER TABLE leads ADD COLUMN IF NOT EXISTS experience VARCHAR(160);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS qualification VARCHAR(160);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS profile VARCHAR(160);

COMMIT;
