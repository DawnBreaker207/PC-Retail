package com.dawn.payment.port.in;

import com.dawn.payment.controller.request.CreatePaymentRequest;
import com.dawn.payment.dto.CreatePaymentResult;
import com.dawn.payment.entity.enums.PaymentMethod;

public interface CreatePaymentUseCase {
    CreatePaymentResult create(CreatePaymentRequest req, Long userId);

    default CreatePaymentResult create(Long orderId, PaymentMethod method, Long userId) {
        return create(new CreatePaymentRequest(orderId, method, null, null), userId);
    }
}
