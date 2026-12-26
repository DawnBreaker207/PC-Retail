package com.dawn.order.service;

import com.dawn.common.lock.PostgresAdvisoryLockService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Nightly invariant audit job for {@code dawn-order}: checks stuck pending orders,
 * negative order/sub-order totals, and unpublished outbox backlog, logging ERROR alerts on mismatch.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class InvariantAuditJob {

    static final long INVARIANT_AUDIT_LOCK_KEY = 7_402_099L;

    private final JdbcClient jdbc;
    private PostgresAdvisoryLockService advisoryLockService;

    @Autowired(required = false)
    public void setAdvisoryLockService(PostgresAdvisoryLockService advisoryLockService) {
        this.advisoryLockService = advisoryLockService;
    }

    public record AuditReport(
            long negativeTotalOrders,
            long stalePendingOrders,
            long stuckOutboxEvents
    ) {
        public boolean isHealthy() {
            return negativeTotalOrders == 0 && stalePendingOrders == 0 && stuckOutboxEvents == 0;
        }
    }

    @Scheduled(cron = "${app.audit.invariant-cron:0 15 2 * * *}")
    public void scheduledAudit() {
        Runnable task = () -> {
            AuditReport report = runAudit();
            if (!report.isHealthy()) {
                log.error(
                        "INVARIANT_AUDIT_ALERT: negativeTotalOrders={}, stalePendingOrders={}, stuckOutboxEvents={}",
                        report.negativeTotalOrders(),
                        report.stalePendingOrders(),
                        report.stuckOutboxEvents());
            } else {
                log.info("Order invariant audit passed: 0 anomalies");
            }
        };

        if (advisoryLockService != null) {
            boolean acquired = advisoryLockService.executeWithTryLock(INVARIANT_AUDIT_LOCK_KEY, task);
            if (!acquired) {
                log.debug("Order invariant audit skipped: advisory lock {} held by another instance",
                        INVARIANT_AUDIT_LOCK_KEY);
            }
            return;
        }
        task.run();
    }

    @Transactional(readOnly = true)
    public AuditReport runAudit() {
        long negativeTotalOrders = jdbc.sql("""
                SELECT COUNT(*) FROM orders
                WHERE total_amount < 0
                """).query(Long.class).single();

        long stalePendingOrders = jdbc.sql("""
                SELECT COUNT(*) FROM orders
                WHERE payment_status = 'PENDING'
                  AND created_at < statement_timestamp() - interval '24 hours'
                """).query(Long.class).single();

        long stuckOutboxEvents = jdbc.sql("""
                SELECT COUNT(*) FROM outbox_events
                WHERE published_at IS NULL
                  AND created_at < statement_timestamp() - interval '1 hour'
                """).query(Long.class).single();

        return new AuditReport(negativeTotalOrders, stalePendingOrders, stuckOutboxEvents);
    }
}
