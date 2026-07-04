-- Multi-vertical migration: adds MBBS + Careers, backfills existing data to MBBS.
-- Idempotent / re-runnable. Run once against Supabase.
BEGIN;

CREATE TABLE IF NOT EXISTS verticals (
  id SERIAL PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  slug VARCHAR(40) NOT NULL UNIQUE,
  color VARCHAR(20) NOT NULL DEFAULT '#6366f1',
  "order" INTEGER NOT NULL DEFAULT 0
);

INSERT INTO verticals (name, slug, color, "order")
VALUES ('MBBS', 'mbbs', '#0ea5e9', 0), ('Careers', 'careers', '#8b5cf6', 1)
ON CONFLICT (slug) DO NOTHING;

-- leads.vertical_id (existing 1238 leads -> MBBS)
ALTER TABLE leads ADD COLUMN IF NOT EXISTS vertical_id INTEGER;
UPDATE leads SET vertical_id = (SELECT id FROM verticals WHERE slug = 'mbbs')
  WHERE vertical_id IS NULL;
ALTER TABLE leads ALTER COLUMN vertical_id SET NOT NULL;
ALTER TABLE leads DROP CONSTRAINT IF EXISTS leads_vertical_id_fkey;
ALTER TABLE leads ADD CONSTRAINT leads_vertical_id_fkey
  FOREIGN KEY (vertical_id) REFERENCES verticals(id);
CREATE INDEX IF NOT EXISTS ix_leads_vertical_id ON leads(vertical_id);

-- stages.vertical_id (existing 8 stages -> MBBS)
ALTER TABLE stages ADD COLUMN IF NOT EXISTS vertical_id INTEGER;
UPDATE stages SET vertical_id = (SELECT id FROM verticals WHERE slug = 'mbbs')
  WHERE vertical_id IS NULL;
ALTER TABLE stages ALTER COLUMN vertical_id SET NOT NULL;
ALTER TABLE stages DROP CONSTRAINT IF EXISTS stages_vertical_id_fkey;
ALTER TABLE stages ADD CONSTRAINT stages_vertical_id_fkey
  FOREIGN KEY (vertical_id) REFERENCES verticals(id);
CREATE INDEX IF NOT EXISTS ix_stages_vertical_id ON stages(vertical_id);

-- user access join table
CREATE TABLE IF NOT EXISTS user_verticals (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  vertical_id INTEGER NOT NULL REFERENCES verticals(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, vertical_id)
);

-- admins see all verticals
INSERT INTO user_verticals (user_id, vertical_id)
SELECT u.id, v.id FROM users u CROSS JOIN verticals v WHERE u.role = 'admin'
ON CONFLICT DO NOTHING;

-- existing members work MBBS
INSERT INTO user_verticals (user_id, vertical_id)
SELECT u.id, (SELECT id FROM verticals WHERE slug = 'mbbs')
FROM users u WHERE u.role = 'member'
ON CONFLICT DO NOTHING;

-- Careers placeholder pipeline (only if Careers has no stages yet)
INSERT INTO stages (name, "order", color, is_won, is_lost, vertical_id)
SELECT x.name, x.ord, x.color, x.won, x.lost,
       (SELECT id FROM verticals WHERE slug = 'careers')
FROM (VALUES
  ('New', 0, '#6366f1', false, false),
  ('Contacted', 1, '#0ea5e9', false, false),
  ('Qualified', 2, '#8b5cf6', false, false),
  ('Won', 3, '#22c55e', true, false),
  ('Lost', 4, '#ef4444', false, true)
) AS x(name, ord, color, won, lost)
WHERE NOT EXISTS (
  SELECT 1 FROM stages s
  JOIN verticals v ON s.vertical_id = v.id
  WHERE v.slug = 'careers'
);

COMMIT;
