-- Price alerts
CREATE TABLE price_alerts (
    id           BIGSERIAL PRIMARY KEY,
    user_id      BIGINT NOT NULL,
    sku_id       BIGINT NOT NULL,
    target_price DECIMAL(14,2) NOT NULL,
    user_email   VARCHAR(255) NOT NULL,
    active       BOOLEAN NOT NULL DEFAULT true,
    notified_at  TIMESTAMP WITH TIME ZONE,
    created_at   TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, sku_id)
);
CREATE INDEX idx_price_alerts_sku ON price_alerts(sku_id, active);

-- Pre-order additions to skus table
ALTER TABLE skus ADD COLUMN IF NOT EXISTS expected_arrival_date DATE;

-- Pre-order requests
CREATE TABLE pre_order_requests (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT NOT NULL,
    user_email  VARCHAR(255) NOT NULL,
    sku_id      BIGINT NOT NULL,
    quantity    INT NOT NULL DEFAULT 1,
    status      VARCHAR(20) NOT NULL DEFAULT 'PENDING',
    created_at  TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    notified_at TIMESTAMP WITH TIME ZONE,
    UNIQUE (user_id, sku_id)
);
CREATE INDEX idx_pre_order_sku ON pre_order_requests(sku_id, status);
