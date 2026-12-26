package com.dawn.inventory.infra.scheduler;

import com.dawn.common.lock.PostgresAdvisoryLockService;
import com.dawn.inventory.infra.persistence.JpaInventoryRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

// cron: push low-stock notifications, skipping already-unread ones to avoid spam
// uses direct JDBC to avoid a dependency on dawn-engagement
@Component
@RequiredArgsConstructor
@Slf4j
public class LowStockAlertJob {

    static final long LOW_STOCK_LOCK_KEY = 7_402_021L;
    private static final int LOW_STOCK_THRESHOLD = 5;

    private final JpaInventoryRepository inventoryRepo;
    private final JdbcTemplate jdbc;
    private PostgresAdvisoryLockService advisoryLockService;

    @Autowired(required = false)
    public void setAdvisoryLockService(PostgresAdvisoryLockService advisoryLockService) {
        this.advisoryLockService = advisoryLockService;
    }

    @Scheduled(fixedDelay = 15 * 60 * 1000)
    @Transactional
    public void alert() {
        if (advisoryLockService != null) {
            boolean acquired = advisoryLockService.executeWithTryLock(LOW_STOCK_LOCK_KEY, this::runAlert);
            if (!acquired) {
                log.debug("Low stock alert skipped: advisory lock {} held by another instance", LOW_STOCK_LOCK_KEY);
            }
            return;
        }
        runAlert();
    }

    private void runAlert() {
        var low = inventoryRepo.findLowStock(LOW_STOCK_THRESHOLD);
        for (var inv : low) {
            Integer exists = jdbc.queryForObject(
                    "SELECT COUNT(*) FROM notification WHERE user_id=1 AND type='LOW_STOCK' AND reference_id=? AND is_read=false",
                    Integer.class, inv.getSkuId());
            if (exists != null && exists > 0) continue;
            jdbc.update(
                    "INSERT INTO notification (user_id,type,title,body,reference_type,reference_id,is_read) VALUES (1,'LOW_STOCK',?,?, 'SKU',?,false)",
                    "Sắp hết hàng SKU " + inv.getSkuId(), "Tồn khả dụng <= 5", inv.getSkuId());
            log.info("Low stock alert sku={}", inv.getSkuId());
        }
    }
}
