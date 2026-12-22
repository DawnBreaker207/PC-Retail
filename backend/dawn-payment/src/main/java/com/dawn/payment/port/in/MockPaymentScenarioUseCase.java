package com.dawn.payment.port.in;

public interface MockPaymentScenarioUseCase {
    void programScenario(Long paymentId, String scenario);
    String scenarioOf(Long paymentId);
}
