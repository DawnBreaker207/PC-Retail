package com.dawn.pricealert.service;

import com.dawn.pricealert.entity.PriceAlert;
import com.dawn.pricealert.repository.JpaPriceAlertRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class PriceAlertService {

    private static final String TOPIC = "notification-events";

    private final JpaPriceAlertRepository repository;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;

    @Transactional
    public void subscribe(Long userId, String userEmail, Long skuId, BigDecimal targetPrice) {
        PriceAlert alert = repository.findByUserIdAndSkuId(userId, skuId)
                .orElse(PriceAlert.builder().userId(userId).skuId(skuId).build());
        alert.setUserEmail(userEmail);
        alert.setTargetPrice(targetPrice);
        alert.setActive(true);
        alert.setNotifiedAt(null);
        repository.save(alert);
    }

    @Transactional
    public void unsubscribe(Long userId, Long skuId) {
        repository.findByUserIdAndSkuId(userId, skuId).ifPresent(alert -> {
            alert.setActive(false);
            repository.save(alert);
        });
    }

    public List<PriceAlert> getActiveAlerts(Long userId) {
        return repository.findByUserIdAndActiveTrue(userId);
    }

    @Transactional
    public void checkAndNotify(Long skuId, BigDecimal newPrice) {
        List<PriceAlert> alerts = repository.findBySkuIdAndActiveTrue(skuId);
        for (PriceAlert alert : alerts) {
            if (alert.getTargetPrice().compareTo(newPrice) >= 0) {
                publish(alert, skuId, newPrice);
                alert.setNotifiedAt(Instant.now());
                alert.setActive(false);
                repository.save(alert);
            }
        }
    }

    private void publish(PriceAlert alert, Long skuId, BigDecimal newPrice) {
        try {
            Map<String, Object> payload = Map.of(
                    "type", "PRICE_ALERT",
                    "recipientId", alert.getUserId(),
                    "recipientEmail", alert.getUserEmail(),
                    "channel", "EMAIL",
                    "templateId", "price-alert",
                    "variables", Map.of("skuId", skuId, "newPrice", newPrice)
            );
            kafkaTemplate.send(TOPIC, objectMapper.writeValueAsString(payload));
        } catch (JsonProcessingException e) {
            log.error("Failed to publish price alert for skuId={}", skuId, e);
        }
    }
}
