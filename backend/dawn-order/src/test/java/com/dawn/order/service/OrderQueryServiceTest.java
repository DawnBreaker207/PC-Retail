package com.dawn.order.service;

import com.dawn.common.contract.CatalogClientPort;
import com.dawn.common.response.ResponsePage;
import com.dawn.order.dto.OrderDto;
import com.dawn.order.entity.Order;
import com.dawn.order.entity.OrderItem;
import com.dawn.order.entity.SubOrder;
import com.dawn.order.port.out.OrderItemRepository;
import com.dawn.order.port.out.OrderRepository;
import com.dawn.order.port.out.SubOrderRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

class OrderQueryServiceTest {

    private OrderRepository orderRepo;
    private SubOrderRepository subOrderRepo;
    private OrderItemRepository orderItemRepo;
    private CatalogClientPort catalogClient;
    private OrderQueryService service;

    @BeforeEach
    void setUp() {
        orderRepo = mock(OrderRepository.class);
        subOrderRepo = mock(SubOrderRepository.class);
        orderItemRepo = mock(OrderItemRepository.class);
        catalogClient = mock(CatalogClientPort.class);
        service = new OrderQueryService(orderRepo, subOrderRepo, orderItemRepo, catalogClient);
    }

    @Test
    void getMyOrdersBatchesSubOrdersItemsAndCatalogNamesInOneRoundTrip() {
        Order o1 = Order.builder().id(1L).userId(7L).totalAmount(BigDecimal.valueOf(100)).build();
        Order o2 = Order.builder().id(2L).userId(7L).totalAmount(BigDecimal.valueOf(200)).build();
        SubOrder s1 = SubOrder.builder().id(11L).orderId(1L).build();
        SubOrder s2 = SubOrder.builder().id(22L).orderId(2L).build();
        OrderItem i1 = OrderItem.builder().id(101L).subOrderId(11L).skuId(500L).quantity(1).unitPrice(BigDecimal.valueOf(100)).build();
        OrderItem i2 = OrderItem.builder().id(102L).subOrderId(22L).skuId(501L).quantity(2).unitPrice(BigDecimal.valueOf(100)).build();

        when(orderRepo.findByUserId(eq(7L), any(Pageable.class)))
                .thenReturn(new PageImpl<>(List.of(o1, o2)));
        when(subOrderRepo.findByOrderIdIn(List.of(1L, 2L))).thenReturn(List.of(s1, s2));
        when(orderItemRepo.findBySubOrderIdIn(List.of(11L, 22L))).thenReturn(List.of(i1, i2));
        when(catalogClient.getNames(List.of(500L, 501L))).thenReturn(Map.of(500L, "CPU", 501L, "RAM"));

        ResponsePage<OrderDto> page = service.getMyOrders(7L, 0, 500);

        assertThat(page.getContent()).hasSize(2);
        assertThat(page.getContent().get(0).subOrders().get(0).items().get(0).skuName()).isEqualTo("CPU");
        verify(subOrderRepo, times(1)).findByOrderIdIn(List.of(1L, 2L));
        verify(subOrderRepo, never()).findByOrderId(any());
        verify(orderItemRepo, times(1)).findBySubOrderIdIn(List.of(11L, 22L));
        verify(orderItemRepo, never()).findBySubOrderId(any());
        verify(catalogClient, times(1)).getNames(List.of(500L, 501L));
    }
}
