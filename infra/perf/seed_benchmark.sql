-- =============================================================================
-- Seed script for isolated PostgreSQL benchmark database (dawn_order_bench)
-- Usage:
--   createdb dawn_order_bench
--   psql -d dawn_order_bench -f backend/dawn-order/src/main/resources/db/migration/V1__baseline.sql
--   psql -d dawn_order_bench -f backend/dawn-order/src/main/resources/db/migration/V8__infra_tables.sql
--   psql -d dawn_order_bench -v scale_orders=100000 -f infra/perf/seed_benchmark.sql
-- =============================================================================
\set ON_ERROR_STOP on
\if :{?scale_orders}
\else
\set scale_orders 100000
\endif

\echo 'Seeding dawn_order_bench with scale_orders=' :scale_orders

BEGIN;

-- 1. Orders (scale_orders rows across 5,000 users)
INSERT INTO orders (user_id, shipping_address, total_amount, tax_amount, payment_status, reserved_until, idempotency_key, created_at)
SELECT
    (g % 5000) + 1 AS user_id,
    '{"city":"HCM","district":"Q1"}'::jsonb,
    (500000 + (g % 50) * 100000)::numeric(14,2),
    0::numeric(14,2),
    CASE
        WHEN g % 20 = 0 THEN 'PENDING'
        WHEN g % 20 = 1 THEN 'FAILED'
        ELSE 'PAID'
    END,
    NOW() - ((g % 720) || ' hours')::interval,
    'bench-idem-' || g,
    NOW() - ((g % 720) || ' hours')::interval
FROM generate_series(1, :scale_orders) AS g;

-- 2. Sub-orders (1.5x orders)
INSERT INTO sub_order (order_id, fulfillment_type, subtotal, shipping_fee, discount_amount, final_amount, status, created_at, updated_at)
SELECT
    o.id,
    CASE WHEN o.id % 5 = 0 THEN 'PICKUP' ELSE 'DELIVERY' END,
    o.total_amount,
    30000::numeric(14,2),
    0::numeric(14,2),
    o.total_amount + 30000,
    CASE
        WHEN o.payment_status = 'PENDING' THEN 'PENDING_PAYMENT'
        WHEN o.payment_status = 'FAILED' THEN 'CANCELLED'
        ELSE 'DELIVERED'
    END,
    o.created_at,
    o.created_at
FROM orders o;

-- 3. Order items (2 items per sub_order)
INSERT INTO order_item (sub_order_id, sku_id, product_name, sku_code, quantity, unit_price)
SELECT
    s.id,
    ((s.id + n) % 500) + 1,
    'Benchmark Part #' || ((s.id + n) % 500),
    'SKU-' || ((s.id + n) % 500),
    1 + (n % 2),
    250000::numeric(14,2)
FROM sub_order s
CROSS JOIN generate_series(1, 2) AS n;

-- 4. Outbox events (scale_orders rows: 95% published > 7 days ago, 5% recent/pending)
INSERT INTO outbox_events (topic, aggregate_type, aggregate_id, event_type, payload, created_at, published_at, attempts)
SELECT
    'order-events',
    'ORDER',
    g,
    'ORDER_CREATED',
    jsonb_build_object('orderId', g),
    NOW() - ((g % 30) || ' days')::interval,
    CASE WHEN g % 20 = 0 THEN NULL ELSE NOW() - ((g % 30) || ' days')::interval END,
    1
FROM generate_series(1, :scale_orders) AS g;

COMMIT;

ANALYZE orders;
ANALYZE sub_order;
ANALYZE order_item;
ANALYZE outbox_events;

SELECT relname,
       n_live_tup AS est_rows,
       pg_size_pretty(pg_table_size(relid)) AS table_only,
       pg_size_pretty(pg_indexes_size(relid)) AS indexes_only,
       pg_size_pretty(pg_total_relation_size(relid)) AS total_size
FROM pg_stat_user_tables
WHERE relname IN ('orders', 'sub_order', 'order_item', 'outbox_events')
ORDER BY pg_total_relation_size(relid) DESC;
