package com.dawn.payment.port.in;

import com.dawn.payment.controller.request.CreatePaymentRequest;
import com.dawn.payment.dto.CreatePaymentResult;

public interface CreatePaymentUseCase {
    CreatePaymentResult create(CreatePaymentRequest req, Long userId);
}
