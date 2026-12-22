package com.dawn.payment.port.out;

import com.dawn.payment.dto.CreatePaymentResult;
import com.dawn.payment.dto.PaymentDto;
import com.dawn.payment.dto.VnpayQueryResult;
import com.dawn.payment.entity.Payment;
import com.dawn.payment.entity.enums.PaymentMethod;

import java.util.Map;

public interface PaymentGatewayPort {
    CreatePaymentResult createPayment(PaymentMethod method, Payment payment);
    boolean verifyCallback(PaymentMethod method, Map<String, String> params);
    void programMockScenario(Long paymentId, String scenario);
    PaymentDto processCallback(PaymentMethod method, Long paymentId, Map<String, String> params);
    VnpayQueryResult queryTransaction(PaymentMethod method, String transactionRef, Long paymentId);
}
