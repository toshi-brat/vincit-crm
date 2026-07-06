-- Module framework: top-level app areas (CRM, Accounts, Resumes, Reports).
-- Members need explicit access per module (granted by admin); admins see all
-- implicitly (checked in app code, not stored). Idempotent.
BEGIN;

CREATE TABLE IF NOT EXISTS modules (
  id SERIAL PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  slug VARCHAR(40) NOT NULL UNIQUE,
  "order" INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS user_modules (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  module_id INTEGER NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
  PRIMARY KEY (user_id, module_id)
);

-- Seed the CRM module (the only one that exists today) and grant every
-- existing member access to it, so nobody loses what they already use.
-- Accounts / Resumes / Reports are added by their own migrations later and
-- are NOT auto-granted to members — admin opts members in from Team.
INSERT INTO modules (name, slug, "order")
VALUES ('CRM', 'crm', 0)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO user_modules (user_id, module_id)
SELECT u.id, (SELECT id FROM modules WHERE slug = 'crm') FROM users u
ON CONFLICT DO NOTHING;

COMMIT;
