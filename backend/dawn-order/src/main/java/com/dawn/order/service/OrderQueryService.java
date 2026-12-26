package com.dawn.order.service;

import com.dawn.common.contract.CatalogClientPort;
import com.dawn.common.exception.wrapper.ResourceNotFoundException;
import com.dawn.common.message.Message;
import com.dawn.common.response.ResponsePage;
import com.dawn.common.util.PageRequests;
import com.dawn.order.dto.OrderDto;
import com.dawn.order.dto.OrderItemDto;
import com.dawn.order.dto.SubOrderDto;
import com.dawn.order.entity.Order;
import com.dawn.order.entity.OrderItem;
import com.dawn.order.entity.SubOrder;
import com.dawn.order.port.in.QueryOrderUseCase;
import com.dawn.order.port.out.OrderItemRepository;
import com.dawn.order.port.out.OrderRepository;
import com.dawn.order.port.out.SubOrderRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class OrderQueryService implements QueryOrderUseCase {
    private final OrderRepository orderRepo;
    private final SubOrderRepository subOrderRepo;
    private final OrderItemRepository orderItemRepo;
    private final CatalogClientPort catalogClient;

    @Override
    @Transactional(readOnly = true)
    public ResponsePage<OrderDto> getMyOrders(Long userId, int page, int size) {
        Pageable pageable = PageRequests.of(page, size, Sort.by("id").descending());
        return toOrderDtoPage(orderRepo.findByUserId(userId, pageable));
    }

    @Override
    @Transactional(readOnly = true)
    public ResponsePage<OrderDto> getAllForStaff(int page, int size) {
        Pageable pageable = PageRequests.of(page, size, Sort.by("id").descending());
        return toOrderDtoPage(orderRepo.findAll(pageable));
    }

    @Override
    @Transactional(readOnly = true)
    public OrderDto getByIdForStaff(Long orderId) {
        Order order = orderRepo.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException(Message.format(Message.Order.NOT_FOUND, orderId)));
        return toOrderDto(order);
    }

    @Transactional(readOnly = true)
    @Override
    public Optional<OrderDto> findByIdempotencyKey(String key) {
        return orderRepo.findByIdempotencyKey(key)
                .map(this::toOrderDto);
    }

    @Transactional(readOnly = true)
    @Override
    public Optional<OrderDto> findByUserIdAndIdempotencyKey(Long userId, String key) {
        return orderRepo.findByUserIdAndIdempotencyKey(userId, key)
                .map(this::toOrderDto);
    }

    @Override
    @Transactional(readOnly = true)
    public OrderDto getById(Long orderId, Long userId) {
        Order order = orderRepo.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException(Message.format(Message.Order.NOT_FOUND, orderId)));

        if (!order.getUserId().equals(userId)) {
            throw new ResourceNotFoundException(Message.format(Message.Order.NOT_FOUND, orderId));
        }
        return toOrderDto(order);
    }

    @Override
    public OrderDto toOrderDto(Order order) {
        List<SubOrder> subOrders = subOrderRepo.findByOrderId(order.getId());
        List<Long> subOrderIds = subOrders.stream().map(SubOrder::getId).toList();
        List<OrderItem> allItems = subOrderIds.isEmpty()
                ? List.of()
                : orderItemRepo.findBySubOrderIdIn(subOrderIds);

        List<Long> allSkuIds = allItems.stream()
                .map(OrderItem::getSkuId)
                .distinct()
                .toList();

        Map<Long, String> nameMap = allSkuIds.isEmpty()
                ? Map.of()
                : catalogClient.getNames(allSkuIds);

        Map<Long, List<OrderItem>> itemsBySubOrder = allItems.stream()
                .collect(Collectors.groupingBy(OrderItem::getSubOrderId));

        return assembleOrderDto(order, subOrders, itemsBySubOrder, nameMap);
    }

    private ResponsePage<OrderDto> toOrderDtoPage(Page<Order> orderPage) {
        List<Order> orders = orderPage.getContent();
        if (orders.isEmpty()) {
            return ResponsePage.of(List.of(), orderPage.getNumber(), orderPage.getSize(), orderPage.getTotalElements());
        }

        List<Long> orderIds = orders.stream().map(Order::getId).toList();
        List<SubOrder> allSubOrders = subOrderRepo.findByOrderIdIn(orderIds);
        List<Long> subOrderIds = allSubOrders.stream().map(SubOrder::getId).toList();
        List<OrderItem> allItems = subOrderIds.isEmpty()
                ? List.of()
                : orderItemRepo.findBySubOrderIdIn(subOrderIds);

        List<Long> allSkuIds = allItems.stream()
                .map(OrderItem::getSkuId)
                .distinct()
                .toList();

        Map<Long, String> nameMap = allSkuIds.isEmpty()
                ? Map.of()
                : catalogClient.getNames(allSkuIds);

        Map<Long, List<SubOrder>> subOrdersByOrder = allSubOrders.stream()
                .collect(Collectors.groupingBy(SubOrder::getOrderId));
        Map<Long, List<OrderItem>> itemsBySubOrder = allItems.stream()
                .collect(Collectors.groupingBy(OrderItem::getSubOrderId));

        List<OrderDto> dtos = orders.stream()
                .map(o -> assembleOrderDto(
                        o,
                        subOrdersByOrder.getOrDefault(o.getId(), List.of()),
                        itemsBySubOrder,
                        nameMap))
                .toList();

        return ResponsePage.of(dtos, orderPage.getNumber(), orderPage.getSize(), orderPage.getTotalElements());
    }

    private OrderDto assembleOrderDto(
            Order order,
            List<SubOrder> subOrders,
            Map<Long, List<OrderItem>> itemsBySubOrder,
            Map<Long, String> nameMap) {
        List<SubOrderDto> subOrderDtos = subOrders.stream()
                .map(s -> {
                    List<OrderItemDto> items = itemsBySubOrder.getOrDefault(s.getId(), List.of()).stream()
                            .map(i -> new OrderItemDto(
                                    i.getSkuId(),
                                    nameMap.getOrDefault(i.getSkuId(), null),
                                    i.getQuantity(),
                                    i.getUnitPrice(),
                                    i.getUnitPrice().multiply(BigDecimal.valueOf(i.getQuantity()))))
                            .toList();
                    return new SubOrderDto(
                            s.getId(),
                            s.getOrderId(),
                            s.getFulfillmentType(),
                            s.getSubtotal(),
                            s.getShippingFee(),
                            s.getDiscountAmount(),
                            s.getFinalAmount(),
                            s.getStatus(),
                            s.getShippingMethod(),
                            s.getShipperId(),
                            s.getDeliveryAttemptedAt(),
                            s.getCodCollectedAt(),
                            items);
                })
                .toList();

        return new OrderDto(
                order.getId(),
                order.getUserId(),
                order.getTotalAmount(),
                order.getPaymentStatus(),
                order.getReservedUntil(),
                subOrderDtos);
    }
}
