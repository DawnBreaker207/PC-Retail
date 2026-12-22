package com.dawn.payment.infra.gateway;

import com.dawn.payment.dto.CreatePaymentResult;
import com.dawn.payment.dto.PaymentDto;
import com.dawn.payment.dto.VnpayQueryResult;
import com.dawn.payment.entity.Payment;
import com.dawn.payment.entity.enums.PaymentMethod;
import com.dawn.payment.infra.mock.MockGatewayAdapter;
import com.dawn.payment.infra.vnpay.VnpayGatewayAdapter;
import com.dawn.payment.port.out.PaymentGatewayPort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Map;

@Component
@RequiredArgsConstructor
public class PaymentGatewayPortAdapter implements PaymentGatewayPort {

    private final PaymentGatewayRegistry gatewayRegistry;

    @Override
    public CreatePaymentResult createPayment(PaymentMethod method, Payment payment) {
        return gatewayRegistry.get(method).createPayment(payment);
    }

    @Override
    public boolean verifyCallback(PaymentMethod method, Map<String, String> params) {
        PaymentGateway gateway = gatewayRegistry.get(method);
        if (gateway instanceof VnpayGatewayAdapter vnpay) {
            return vnpay.verifyCallback(params);
        }
        if (gateway instanceof MockGatewayAdapter mock) {
            return mock.verifyCallback(params);
        }
        return false;
    }

    @Override
    public void programMockScenario(Long paymentId, String scenario) {
        MockGatewayAdapter mock = (MockGatewayAdapter) gatewayRegistry.get(PaymentMethod.MOCK);
        mock.programScenario(paymentId, scenario);
    }

    @Override
    public PaymentDto processCallback(PaymentMethod method, Long paymentId, Map<String, String> params) {
        return gatewayRegistry.get(method).processCallback(paymentId, params);
    }

    @Override
    public VnpayQueryResult queryTransaction(PaymentMethod method, String transactionRef, Long paymentId) {
        PaymentGateway gateway = gatewayRegistry.get(method);
        if (gateway instanceof MockGatewayAdapter mock) {
            return mock.queryTransaction(transactionRef, paymentId);
        }
        return ((VnpayGatewayAdapter) gateway).queryTransaction(transactionRef, paymentId);
    }
}
