package com.dawn.payment.controller;

import com.dawn.common.security.AuthorizationConstants;
import com.dawn.payment.port.in.MockPaymentScenarioUseCase;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

/**
 * Non-production endpoint to program mock payment scenarios (SUCCESS/FAILED/TIMEOUT/PENDING)
 * for demo and black-box testing. Excluded when the {@code prod} profile is active.
 */
@Profile("!prod")
@RestController
@RequestMapping("/payments")
@RequiredArgsConstructor
public class PaymentMockController {

    private final MockPaymentScenarioUseCase mockPaymentScenarioUseCase;

    @PostMapping("/mock/{id}/scenario")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public Map<String, String> programMockScenario(
            @PathVariable Long id,
            @RequestBody Map<String, String> body) {
        mockPaymentScenarioUseCase.programScenario(id, body.get("scenario"));
        return Map.of("paymentId", String.valueOf(id), "scenario", mockPaymentScenarioUseCase.scenarioOf(id));
    }
}
