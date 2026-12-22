package com.dawn.rma.controller;

import com.dawn.common.security.AuthorizationConstants;
import com.dawn.common.exception.wrapper.InvalidRequestException;
import com.dawn.common.utils.SecurityUtils;
import com.dawn.rma.entity.ReturnRequest;
import com.dawn.rma.port.in.QueryReturnUseCase;
import com.dawn.rma.port.in.RequestReturnUseCase;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController("rmaReturnController")
@RequiredArgsConstructor
public class ReturnController {

    private final RequestReturnUseCase returnCommandService;
    private final QueryReturnUseCase returnQueryService;

    @PostMapping("/orders/{orderId}/return-requests")
    @PreAuthorize(AuthorizationConstants.CUSTOMER_ONLY)
    public ReturnRequest request(
            @PathVariable Long orderId,
            @RequestParam(required = false) Long subOrderId,
            @RequestBody Map<String, Object> body) {
        Long userId = SecurityUtils.getCurrentUserId();
        if (subOrderId == null && body.get("subOrderId") != null) {
            subOrderId = Long.valueOf(body.get("subOrderId").toString());
        }
        if (subOrderId == null) {
            throw new InvalidRequestException("subOrderId is required");
        }
        String reason = (String) body.getOrDefault("reason", "");
        List<String> images = body.get("images") instanceof List<?> rawImages
                ? rawImages.stream().map(String::valueOf).toList()
                : List.of();
        return returnCommandService.request(subOrderId, userId, reason, images);
    }

    @GetMapping("/return-requests/sub-order/{subOrderId}")
    @PreAuthorize(AuthorizationConstants.CUSTOMER_ONLY)
    public ReturnRequest getBySubOrder(@PathVariable Long subOrderId) {
        return returnQueryService.getBySubOrder(subOrderId, SecurityUtils.getCurrentUserId());
    }

    @GetMapping("/return-requests/{requestId}")
    @PreAuthorize("isAuthenticated()")
    public ReturnRequest get(@PathVariable Long requestId) {
        String role = SecurityUtils.getCurrentUserRole();
        boolean privileged = "ROLE_ADMIN".equals(role) || "ROLE_STAFF".equals(role)
                || "ADMIN".equals(role) || "STAFF".equals(role);
        return returnQueryService.getForUser(requestId, SecurityUtils.getCurrentUserId(), privileged);
    }

    @GetMapping("/staff/return-requests")
    @PreAuthorize(AuthorizationConstants.STAFF_OR_ADMIN)
    public List<ReturnRequest> staffList(@RequestParam(required = false) String status) {
        return returnQueryService.staffList(status);
    }

    @PostMapping("/return-requests/{requestId}/dispute")
    @PreAuthorize(AuthorizationConstants.CUSTOMER_ONLY)
    public ReturnRequest dispute(@PathVariable Long requestId,
                                 @RequestBody Map<String, Object> body) {
        Object note = body.get("note");
        return returnCommandService.dispute(requestId, SecurityUtils.getCurrentUserId(),
                note == null ? null : note.toString());
    }

    @PutMapping("/admin/return-requests/{requestId}/resolve")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public ReturnRequest resolve(@PathVariable Long requestId, @RequestBody Map<String, Object> body) {
        boolean overturn = Boolean.parseBoolean(String.valueOf(body.getOrDefault("overturn", "false")));
        Object note = body.get("note");
        return returnCommandService.resolveDispute(requestId, SecurityUtils.getCurrentUserId(), overturn,
                note == null ? null : note.toString());
    }

    @PutMapping("/admin/return-requests/{requestId}/approve")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public ReturnRequest approve(@PathVariable Long requestId, @RequestBody Map<String, Object> body) {
        Long staffId = SecurityUtils.getCurrentUserId();
        BigDecimal amount = body.get("amount") == null ? BigDecimal.ZERO
                : new BigDecimal(body.get("amount").toString());
        String method = (String) body.getOrDefault("refundMethod", "BANK_TRANSFER_MANUAL");
        return returnCommandService.approve(requestId, staffId, amount, method);
    }

    @PutMapping("/admin/return-requests/{requestId}/reject")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public ReturnRequest reject(@PathVariable Long requestId) {
        return returnCommandService.reject(requestId, SecurityUtils.getCurrentUserId());
    }
}
