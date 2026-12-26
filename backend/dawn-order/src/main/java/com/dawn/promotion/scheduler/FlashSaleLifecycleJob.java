package com.dawn.promotion.scheduler;

import com.dawn.common.lock.PostgresAdvisoryLockService;
import com.dawn.promotion.infra.persistence.JpaFlashSaleCampaignRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Component
@RequiredArgsConstructor
@Slf4j
public class FlashSaleLifecycleJob {

    static final long FLASH_SALE_LOCK_KEY = 7_402_022L;

    private final JpaFlashSaleCampaignRepository campaignRepository;
    private PostgresAdvisoryLockService advisoryLockService;

    @Autowired(required = false)
    public void setAdvisoryLockService(PostgresAdvisoryLockService advisoryLockService) {
        this.advisoryLockService = advisoryLockService;
    }

    @Scheduled(fixedRate = 60_000)
    @Transactional
    public void processCampaignLifecycle() {
        if (advisoryLockService != null) {
            boolean acquired = advisoryLockService.executeWithTryLock(FLASH_SALE_LOCK_KEY, this::runLifecycle);
            if (!acquired) {
                log.debug("FlashSale lifecycle skipped: advisory lock {} held by another instance", FLASH_SALE_LOCK_KEY);
            }
            return;
        }
        runLifecycle();
    }

    private void runLifecycle() {
        Instant now = Instant.now();
        int activated = campaignRepository.activeCampaigns(now);
        int ended = campaignRepository.endCampaigns(now);
        if (activated > 0 || ended > 0) {
            log.info("FlashSale lifecycle: {} activated, {} ended", activated, ended);
        }
    }
}
