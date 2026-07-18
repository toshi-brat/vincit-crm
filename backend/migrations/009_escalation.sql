-- Senior escalation: a member flags a lead for a senior's follow-up without
-- losing ownership. Orthogonal to stage. Idempotent.
BEGIN;

ALTER TABLE leads ADD COLUMN IF NOT EXISTS escalated_to_id INTEGER REFERENCES users(id);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS escalated_by_id INTEGER REFERENCES users(id);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS escalated_at TIMESTAMPTZ;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS escalation_note TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS escalation_status VARCHAR(12);
ALTER TABLE leads ADD COLUMN IF NOT EXISTS escalation_resolved_at TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS ix_leads_escalated_to_id ON leads(escalated_to_id);
CREATE INDEX IF NOT EXISTS ix_leads_escalation_status ON leads(escalation_status);

COMMIT;
