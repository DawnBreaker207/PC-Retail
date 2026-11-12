package com.dawn.preorder.service;

import com.dawn.preorder.entity.PreOrderRequest;
import com.dawn.preorder.repository.JpaPreOrderRequestRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.kafka.core.KafkaTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class PreOrderService {

    private static final String TOPIC = "notification-events";

    private final JpaPreOrderRequestRepository repository;
    private final KafkaTemplate<String, String> kafkaTemplate;
    private final ObjectMapper objectMapper;

    @Transactional
    public void register(Long userId, String userEmail, Long skuId, int quantity) {
        PreOrderRequest req = repository.findByUserIdAndSkuId(userId, skuId)
                .orElse(PreOrderRequest.builder().userId(userId).skuId(skuId).build());
        req.setUserEmail(userEmail);
        req.setQuantity(quantity);
        req.setStatus("PENDING");
        req.setNotifiedAt(null);
        repository.save(req);
    }

    @Transactional
    public void cancel(Long userId, Long skuId) {
        repository.findByUserIdAndSkuId(userId, skuId).ifPresent(req -> {
            req.setStatus("CANCELLED");
            repository.save(req);
        });
    }

    public List<PreOrderRequest> getUserRequests(Long userId) {
        return repository.findByUserIdAndStatusNot(userId, "CANCELLED");
    }

    @Transactional
    public void notifyWhenAvailable(Long skuId) {
        List<PreOrderRequest> pending = repository.findBySkuIdAndStatus(skuId, "PENDING");
        for (PreOrderRequest req : pending) {
            try {
                Map<String, Object> payload = Map.of(
                        "type", "PRE_ORDER_AVAILABLE",
                        "recipientId", req.getUserId(),
                        "recipientEmail", req.getUserEmail(),
                        "channel", "EMAIL",
                        "templateId", "pre-order-available",
                        "variables", Map.of("skuId", skuId)
                );
                kafkaTemplate.send(TOPIC, objectMapper.writeValueAsString(payload));
                req.setStatus("NOTIFIED");
                req.setNotifiedAt(Instant.now());
                repository.save(req);
            } catch (JsonProcessingException e) {
                log.error("Failed to publish pre-order notification for skuId={}, userId={}", skuId, req.getUserId(), e);
            }
        }
    }
}
