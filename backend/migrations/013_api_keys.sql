-- Inbound lead ingestion credentials (Facebook Lead Ads etc. via a connector)
CREATE TABLE IF NOT EXISTS api_keys (
    id           SERIAL PRIMARY KEY,
    name         VARCHAR(120) NOT NULL,
    key_prefix   VARCHAR(20)  NOT NULL,
    key_hash     VARCHAR(64)  NOT NULL UNIQUE,
    vertical_id  INTEGER      NOT NULL REFERENCES verticals(id),
    source       VARCHAR(80)  NOT NULL DEFAULT 'facebook',
    active       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_by   INTEGER      REFERENCES users(id),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT now(),
    last_used_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS ix_api_keys_key_hash ON api_keys (key_hash);
CREATE INDEX IF NOT EXISTS ix_api_keys_key_prefix ON api_keys (key_prefix);
CREATE INDEX IF NOT EXISTS ix_api_keys_vertical_id ON api_keys (vertical_id);
