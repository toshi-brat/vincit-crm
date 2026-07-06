-- Day work: per-lead follow-up date + next action note. Idempotent.
BEGIN;

ALTER TABLE leads ADD COLUMN IF NOT EXISTS follow_up_at DATE;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS next_action VARCHAR(255);
CREATE INDEX IF NOT EXISTS ix_leads_follow_up_at ON leads(follow_up_at);

COMMIT;
