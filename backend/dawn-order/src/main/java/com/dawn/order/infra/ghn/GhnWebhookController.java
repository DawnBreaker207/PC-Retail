package com.dawn.order.infra.ghn;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;
import java.util.Map;

/**
 * Receives real-time delivery status updates from GHN (Giao Hàng Nhanh).
 * GHN sends POST callbacks to this endpoint when shipment status changes.
 * When {@code app.ghn.webhook-secret} is configured, requests must include a valid
 * HMAC-SHA256 hex digest in {@code X-GHN-Signature} (verified in constant time).
 */
@RestController
@RequestMapping("/webhooks/ghn")
@RequiredArgsConstructor
@Slf4j
public class GhnWebhookController {

    private static final String SIGNATURE_HEADER = "X-GHN-Signature";
    private static final String HMAC_SHA256 = "HmacSHA256";

    private final GhnWebhookService ghnWebhookService;
    private final ObjectMapper objectMapper;

    @Value("${app.ghn.webhook-secret:}")
    private String webhookSecret;

    @PostMapping
    public ResponseEntity<Void> onWebhook(
            @RequestBody byte[] rawBody,
            @RequestHeader(value = SIGNATURE_HEADER, required = false) String signature) {
        if (!isValidSignature(rawBody, signature)) {
            log.warn("GHN webhook rejected due to missing or invalid signature");
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }

        Map<String, Object> payload;
        try {
            payload = objectMapper.readValue(rawBody, new TypeReference<>() {});
        } catch (Exception e) {
            log.warn("GHN webhook rejected due to invalid JSON body: {}", e.getMessage());
            return ResponseEntity.badRequest().build();
        }

        String orderCode = (String) payload.get("OrderCode");
        String status = (String) payload.get("Status");

        if (orderCode == null || status == null) {
            log.warn("GHN webhook missing OrderCode or Status: {}", payload);
            return ResponseEntity.ok().build();
        }

        ghnWebhookService.processStatusUpdate(orderCode, status);
        return ResponseEntity.ok().build();
    }

    private boolean isValidSignature(byte[] rawBody, String signature) {
        if (webhookSecret == null || webhookSecret.isBlank()) {
            log.warn("app.ghn.webhook-secret is not configured; skipping GHN webhook signature check");
            return true;
        }
        if (signature == null || signature.isBlank()) {
            return false;
        }
        try {
            Mac mac = Mac.getInstance(HMAC_SHA256);
            mac.init(new SecretKeySpec(webhookSecret.getBytes(StandardCharsets.UTF_8), HMAC_SHA256));
            String expected = HexFormat.of().formatHex(mac.doFinal(rawBody));
            String actual = signature.trim().toLowerCase();
            return MessageDigest.isEqual(
                    expected.getBytes(StandardCharsets.UTF_8),
                    actual.getBytes(StandardCharsets.UTF_8));
        } catch (Exception e) {
            log.error("Failed to compute GHN webhook HMAC signature: {}", e.getMessage());
            return false;
        }
    }
}
