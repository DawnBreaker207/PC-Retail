-- =============================================================================
-- Benchmark EXPLAIN (ANALYZE, BUFFERS) suite for PC-Retail (dawn_order_bench)
-- Follows docs/rules/performance-verification.md ("No Evidence, No Claim").
-- Usage:
--   psql -d dawn_order_bench -f infra/perf/benchmark_queries.sql
-- =============================================================================
\timing on

\echo '=== Q1: OrderQueryService.getMyOrders — Page of 20 orders for user_id=42 ==='
EXPLAIN (ANALYZE, BUFFERS)
SELECT *
FROM orders
WHERE user_id = 42
ORDER BY id DESC
LIMIT 20 OFFSET 0;

\echo '=== Q2 (AFTER): OrderQueryService batch sub_order lookup (IN 20 order_ids) ==='
EXPLAIN (ANALYZE, BUFFERS)
SELECT *
FROM sub_order
WHERE order_id IN (
    SELECT id FROM orders WHERE user_id = 42 ORDER BY id DESC LIMIT 20
);

\echo '=== Q3 (AFTER): OrderQueryService batch order_item lookup (IN sub_order_ids) ==='
EXPLAIN (ANALYZE, BUFFERS)
SELECT *
FROM order_item
WHERE sub_order_id IN (
    SELECT s.id FROM sub_order s
    WHERE s.order_id IN (SELECT id FROM orders WHERE user_id = 42 ORDER BY id DESC LIMIT 20)
);

\echo '=== Q4: OutboxRelay.findPendingEventsWithLock (FOR UPDATE SKIP LOCKED) ==='
EXPLAIN (ANALYZE, BUFFERS)
SELECT *
FROM outbox_events
WHERE published_at IS NULL
ORDER BY id ASC
LIMIT 100
FOR UPDATE SKIP LOCKED;

\echo '=== Q5: ChunkedPurgeSupport on outbox_events (older than 7 days, batch 1000) ==='
BEGIN;
EXPLAIN (ANALYZE, BUFFERS)
WITH batch AS (
    SELECT id
    FROM outbox_events
    WHERE published_at < statement_timestamp() - make_interval(days => 7)
    LIMIT 1000
    FOR UPDATE SKIP LOCKED
)
DELETE FROM outbox_events t
USING batch
WHERE t.id = batch.id;
ROLLBACK;

\echo '=== Q6: InvariantAuditJob checks (negative totals, stale PENDING > 24h, stuck outbox > 1h) ==='
EXPLAIN (ANALYZE, BUFFERS)
SELECT COUNT(*) FROM orders WHERE payment_status = 'PENDING' AND created_at < statement_timestamp() - interval '24 hours';

EXPLAIN (ANALYZE, BUFFERS)
SELECT COUNT(*) FROM outbox_events WHERE published_at IS NULL AND created_at < statement_timestamp() - interval '1 hour';
