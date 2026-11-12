package com.dawn.preorder.controller;

import com.dawn.common.response.ResponseObject;
import com.dawn.common.security.AuthorizationConstants;
import com.dawn.preorder.entity.PreOrderRequest;
import com.dawn.preorder.service.PreOrderService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class PreOrderController {

    private final PreOrderService preOrderService;

    public record PreOrderRegisterRequest(int quantity, String userEmail) {}

    @PostMapping("/skus/{skuId}/pre-order")
    @PreAuthorize(AuthorizationConstants.CUSTOMER_ONLY)
    public ResponseObject<Void> register(
            @PathVariable Long skuId,
            @RequestBody PreOrderRegisterRequest request,
            @AuthenticationPrincipal Long userId) {
        preOrderService.register(userId, request.userEmail(), skuId, request.quantity());
        return ResponseObject.success(null);
    }

    @DeleteMapping("/skus/{skuId}/pre-order")
    @PreAuthorize(AuthorizationConstants.CUSTOMER_ONLY)
    public ResponseObject<Void> cancel(
            @PathVariable Long skuId,
            @AuthenticationPrincipal Long userId) {
        preOrderService.cancel(userId, skuId);
        return ResponseObject.success(null);
    }

    @GetMapping("/skus/my-pre-orders")
    @PreAuthorize(AuthorizationConstants.CUSTOMER_ONLY)
    public ResponseObject<List<PreOrderRequest>> myPreOrders(@AuthenticationPrincipal Long userId) {
        return ResponseObject.success(preOrderService.getUserRequests(userId));
    }
}
