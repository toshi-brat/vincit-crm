-- Products (universities / visa types) + lead -> product mapping. Idempotent.
BEGIN;

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  vertical_id INTEGER NOT NULL REFERENCES verticals(id),
  name VARCHAR(160) NOT NULL,
  country VARCHAR(80),
  price VARCHAR(100),
  details TEXT,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_products_vertical_id ON products(vertical_id);

ALTER TABLE leads ADD COLUMN IF NOT EXISTS product_id INTEGER;
ALTER TABLE leads DROP CONSTRAINT IF EXISTS leads_product_id_fkey;
ALTER TABLE leads ADD CONSTRAINT leads_product_id_fkey
  FOREIGN KEY (product_id) REFERENCES products(id);
CREATE INDEX IF NOT EXISTS ix_leads_product_id ON leads(product_id);

COMMIT;
