-- dawn-ai: vector embeddings for semantic search

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS product_embedding
(
    id             BIGSERIAL    PRIMARY KEY,
    sku_id         BIGINT       NOT NULL UNIQUE,
    embedding      vector(1536) NOT NULL,
    embedding_text TEXT         NOT NULL,
    model_version  VARCHAR(50)  NOT NULL,
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_product_embedding_hnsw
    ON product_embedding USING hnsw (embedding vector_cosine_ops);
