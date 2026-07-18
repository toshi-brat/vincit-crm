-- College marketing copy for brochures (tagline + highlight bullets). Idempotent.
BEGIN;

ALTER TABLE products ADD COLUMN IF NOT EXISTS tagline VARCHAR(200);
ALTER TABLE products ADD COLUMN IF NOT EXISTS highlights TEXT;

COMMIT;
