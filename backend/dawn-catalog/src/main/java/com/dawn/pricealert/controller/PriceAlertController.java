package com.dawn.pricealert.controller;

import com.dawn.common.response.ResponseObject;
import com.dawn.common.security.AuthorizationConstants;
import com.dawn.pricealert.entity.PriceAlert;
import com.dawn.pricealert.service.PriceAlertService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class PriceAlertController {

    private final PriceAlertService priceAlertService;

    public record PriceAlertRequest(BigDecimal targetPrice, String userEmail) {}

    @PostMapping("/skus/{skuId}/price-alerts")
    @PreAuthorize(AuthorizationConstants.CUSTOMER_ONLY)
    public ResponseObject<Void> subscribe(
            @PathVariable Long skuId,
            @RequestBody PriceAlertRequest request,
            @AuthenticationPrincipal Long userId) {
        priceAlertService.subscribe(userId, request.userEmail(), skuId, request.targetPrice());
        return ResponseObject.success(null);
    }

    @DeleteMapping("/skus/{skuId}/price-alerts")
    @PreAuthorize(AuthorizationConstants.CUSTOMER_ONLY)
    public ResponseObject<Void> unsubscribe(
            @PathVariable Long skuId,
            @AuthenticationPrincipal Long userId) {
        priceAlertService.unsubscribe(userId, skuId);
        return ResponseObject.success(null);
    }

    @GetMapping("/skus/my-price-alerts")
    @PreAuthorize(AuthorizationConstants.CUSTOMER_ONLY)
    public ResponseObject<List<PriceAlert>> myAlerts(@AuthenticationPrincipal Long userId) {
        return ResponseObject.success(priceAlertService.getActiveAlerts(userId));
    }
}
