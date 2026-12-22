package com.dawn.shipping.controller;

import com.dawn.common.response.ResponseObject;
import com.dawn.common.response.ResponsePage;
import com.dawn.common.utils.SecurityUtils;
import com.dawn.shipping.dto.CarrierWebhookRequest;
import com.dawn.shipping.dto.ShippingOrderDto;
import com.dawn.shipping.port.in.CreateShipmentUseCase;
import com.dawn.shipping.port.in.QueryShipmentUseCase;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.ObjectMapper;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.HexFormat;

@RestController
@RequestMapping("/shipping")
@RequiredArgsConstructor
@Slf4j
public class ShippingController {

    private static final String SIGNATURE_HEADER = "X-Shipping-Signature";
    private static final String HMAC_SHA256 = "HmacSHA256";

    private final CreateShipmentUseCase shippingCommandService;
    private final QueryShipmentUseCase shippingQueryService;
    private final ObjectMapper objectMapper;

    @Value("${app.shipping.webhook-secret:}")
    private String webhookSecret;

    @GetMapping("/orders/{orderId}")
    @PreAuthorize("isAuthenticated()")
    public ResponseObject<ShippingOrderDto> getByOrder(@PathVariable Long orderId) {
        String role = SecurityUtils.getCurrentUserRole();
        boolean privileged = "ROLE_ADMIN".equals(role) || "ROLE_STAFF".equals(role)
                || "ADMIN".equals(role) || "STAFF".equals(role);
        return ResponseObject.success(
                shippingQueryService.getByOrderIdForUser(orderId, SecurityUtils.getCurrentUserId(), privileged));
    }

    @GetMapping("/my")
    public ResponseObject<ResponsePage<ShippingOrderDto>> myShipments(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size) {
        Long userId = SecurityUtils.getCurrentUserId();
        Pageable pageable = PageRequest.of(page, size);
        return ResponseObject.success(shippingQueryService.listByUser(userId, pageable));
    }

    @PostMapping("/webhook/callback")
    public ResponseEntity<ResponseObject<Void>> carrierCallback(
            @RequestBody byte[] rawBody,
            @RequestHeader(value = SIGNATURE_HEADER, required = false) String signature) {
        if (!isValidSignature(rawBody, signature)) {
            log.warn("Shipping webhook rejected due to missing or invalid signature");
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        CarrierWebhookRequest request;
        try {
            request = objectMapper.readValue(rawBody, CarrierWebhookRequest.class);
        } catch (Exception e) {
            log.warn("Shipping webhook rejected due to invalid JSON body: {}", e.getMessage());
            return ResponseEntity.badRequest().build();
        }
        shippingCommandService.updateStatus(request.trackingCode(), request.status());
        return ResponseEntity.ok(ResponseObject.success(null));
    }

    private boolean isValidSignature(byte[] rawBody, String signature) {
        if (webhookSecret == null || webhookSecret.isBlank()) {
            log.warn("app.shipping.webhook-secret is not configured; skipping shipping webhook signature check");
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
            log.error("Failed to compute shipping webhook HMAC signature: {}", e.getMessage());
            return false;
        }
    }
}
