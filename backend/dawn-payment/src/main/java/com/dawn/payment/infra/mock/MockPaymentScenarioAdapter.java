package com.dawn.payment.infra.mock;

import com.dawn.payment.entity.enums.PaymentMethod;
import com.dawn.payment.infra.gateway.PaymentGatewayRegistry;
import com.dawn.payment.port.in.MockPaymentScenarioUseCase;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Service;

@Profile("!prod")
@Service
@RequiredArgsConstructor
public class MockPaymentScenarioAdapter implements MockPaymentScenarioUseCase {

    private final PaymentGatewayRegistry gatewayRegistry;

    @Override
    public void programScenario(Long paymentId, String scenario) {
        MockGatewayAdapter mock = (MockGatewayAdapter) gatewayRegistry.get(PaymentMethod.MOCK);
        mock.programScenario(paymentId, scenario);
    }

    @Override
    public String scenarioOf(Long paymentId) {
        MockGatewayAdapter mock = (MockGatewayAdapter) gatewayRegistry.get(PaymentMethod.MOCK);
        return mock.scenarioOf(paymentId);
    }
}
