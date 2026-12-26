-- dawn-ai: autonomous Read-Model projection tables for search, similarity, and build optimizer
-- Per AGENTS.md Rule 1, dawn-ai maintains its own read-model tables inside dawn_ai_db.

CREATE TABLE IF NOT EXISTS category
(
    id   BIGINT PRIMARY KEY,
    name VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS brand
(
    id   BIGINT PRIMARY KEY,
    name VARCHAR(255) NOT NULL
);

CREATE TABLE IF NOT EXISTS sku
(
    id            BIGINT PRIMARY KEY,
    sku_code      VARCHAR(100),
    name          VARCHAR(255) NOT NULL,
    description   TEXT,
    price         NUMERIC(15, 2) NOT NULL DEFAULT 0,
    thumbnail_url VARCHAR(500),
    category_id   BIGINT REFERENCES category (id),
    brand_id      BIGINT REFERENCES brand (id),
    specs         JSONB,
    deleted_at    TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_ai_sku_category ON sku (category_id) WHERE deleted_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_ai_sku_deleted  ON sku (deleted_at);
