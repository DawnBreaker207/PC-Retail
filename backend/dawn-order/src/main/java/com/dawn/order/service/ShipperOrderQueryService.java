package com.dawn.order.service;

import com.dawn.common.exception.wrapper.InvalidRequestException;
import com.dawn.common.response.ResponsePage;
import com.dawn.order.dto.SubOrderDto;
import com.dawn.order.entity.SubOrder;
import com.dawn.order.entity.enums.SubOrderStatus;
import com.dawn.order.port.out.SubOrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class ShipperOrderQueryService {

    private final SubOrderRepository subOrderRepo;

    @Transactional(readOnly = true)
    public ResponsePage<SubOrderDto> myOrders(Long shipperId, int page, int size, SubOrderStatus status) {
        var pageable = PageRequest.of(page, size);
        var result = status != null
                ? subOrderRepo.findByShipperIdAndStatus(shipperId, status, pageable)
                : subOrderRepo.findByShipperId(shipperId, pageable);
        return ResponsePage.of(result.map(this::toDto));
    }

    @Transactional(readOnly = true)
    public void assertAssignedToMe(Long subOrderId, Long shipperId) {
        subOrderRepo.findById(subOrderId).ifPresent(so -> {
            if (!shipperId.equals(so.getShipperId())) {
                throw new InvalidRequestException("Sub-order not assigned to you");
            }
        });
    }

    private SubOrderDto toDto(SubOrder so) {
        return new SubOrderDto(so.getId(), so.getOrderId(), so.getFulfillmentType(),
                so.getSubtotal(), so.getShippingFee(), so.getDiscountAmount(), so.getFinalAmount(),
                so.getStatus(), so.getShippingMethod(), so.getShipperId(),
                so.getDeliveryAttemptedAt(), so.getCodCollectedAt(), null);
    }
}
