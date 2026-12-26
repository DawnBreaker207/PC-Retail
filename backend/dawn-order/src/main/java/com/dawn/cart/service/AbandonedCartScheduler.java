package com.dawn.cart.service;

import com.dawn.cart.entity.CartAbandonNotification;
import com.dawn.cart.port.out.CartAbandonNotificationPort;
import com.dawn.cart.port.out.CartItemRepository;
import com.dawn.common.lock.PostgresAdvisoryLockService;
import tools.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
@Slf4j
public class AbandonedCartScheduler {

    private static final String TOPIC = "notification-events";
    private static final long ABANDON_MINUTES = 30;
    private static final long COOLDOWN_HOURS = 24;
    static final long ABANDONED_CART_LOCK_KEY = 7_402_015L;

    private final CartItemRepository cartItemRepository;
    private final CartAbandonNotificationPort notificationRepository;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;
    private PostgresAdvisoryLockService advisoryLockService;

    @Autowired(required = false)
    public void setAdvisoryLockService(PostgresAdvisoryLockService advisoryLockService) {
        this.advisoryLockService = advisoryLockService;
    }

    @Scheduled(fixedDelay = 30 * 60 * 1000)
    @Transactional
    public void checkAbandonedCarts() {
        if (advisoryLockService != null) {
            boolean acquired = advisoryLockService.executeWithTryLock(ABANDONED_CART_LOCK_KEY, this::processAbandonedCarts);
            if (!acquired) {
                log.debug("Abandoned cart scan skipped: advisory lock {} held by another instance",
                        ABANDONED_CART_LOCK_KEY);
            }
            return;
        }
        processAbandonedCarts();
    }

    private void processAbandonedCarts() {
        Instant cutoff = Instant.now().minus(ABANDON_MINUTES, ChronoUnit.MINUTES);
        Instant cooldownCutoff = Instant.now().minus(COOLDOWN_HOURS, ChronoUnit.HOURS);

        List<Long> candidates = cartItemRepository.findUserIdsWithCartOlderThan(cutoff);

        for (Long userId : candidates) {
            boolean recentlyNotified = notificationRepository.findById(userId)
                    .map(n -> n.getNotifiedAt().isAfter(cooldownCutoff))
                    .orElse(false);
            if (recentlyNotified) continue;

            int itemCount = cartItemRepository.countByUserId(userId);
            if (itemCount == 0) continue;

            try {
                Map<String, Object> payload = Map.of(
                        "type", "ABANDONED_CART",
                        "recipientId", userId,
                        "channel", "EMAIL",
                        "templateId", "abandoned-cart",
                        "variables", Map.of("itemCount", itemCount)
                );
                kafkaTemplate.send(TOPIC, objectMapper.writeValueAsString(payload));

                CartAbandonNotification record = CartAbandonNotification.builder()
                        .userId(userId)
                        .notifiedAt(Instant.now())
                        .build();
                notificationRepository.save(record);
            } catch (Exception e) {
                log.error("Failed to publish abandoned cart notification for userId={}", userId, e);
            }
        }
    }
}
