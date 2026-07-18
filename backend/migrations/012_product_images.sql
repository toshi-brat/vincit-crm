-- Brochure imagery: per-product logo + campus photo filenames
-- (files live under DATA_DIR/product_images on the api volume)
ALTER TABLE products ADD COLUMN IF NOT EXISTS logo_path VARCHAR(255);
ALTER TABLE products ADD COLUMN IF NOT EXISTS photo_path VARCHAR(255);
