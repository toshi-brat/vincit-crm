-- Login history, for the admin daily-work report. Idempotent.
BEGIN;

CREATE TABLE IF NOT EXISTS login_log (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id),
  ip_address VARCHAR(60),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_login_log_user_id ON login_log(user_id);
CREATE INDEX IF NOT EXISTS ix_login_log_created_at ON login_log(created_at);

COMMIT;
