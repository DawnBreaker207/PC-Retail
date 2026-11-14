package com.dawn.inventory.service;

import com.dawn.common.exception.wrapper.InvalidRequestException;
import com.dawn.inventory.dto.StockDecrementCommandDto;
import com.dawn.inventory.entity.Inventory;
import com.dawn.inventory.infra.persistence.JpaInventoryRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WarehouseRoutingServiceTest {

    @Mock
    JpaInventoryRepository inventoryRepository;

    WarehouseRoutingService routingService;

    @BeforeEach
    void setUp() {
        routingService = new WarehouseRoutingService(inventoryRepository);
    }

    private Inventory inv(Long warehouseId, Long skuId, int stock, int reserved) {
        return Inventory.builder()
                .warehouseId(warehouseId)
                .skuId(skuId)
                .stockQuantity(stock)
                .reservedQuantity(reserved)
                .build();
    }

    @Test
    @DisplayName("Chọn đúng kho có đủ số lượng cho toàn bộ giỏ hàng")
    void routesToFulfillableWarehouse() {
        List<StockDecrementCommandDto> items = List.of(
                new StockDecrementCommandDto(10L, 2),
                new StockDecrementCommandDto(20L, 1)
        );

        // Kho 1: SKU 10 có 1 cái (thiếu), SKU 20 có 5 cái
        // Kho 2: SKU 10 có 5 cái, SKU 20 có 2 cái (đủ cả 2)
        when(inventoryRepository.findBySkuIdIn(List.of(10L, 20L))).thenReturn(List.of(
                inv(1L, 10L, 1, 0),
                inv(1L, 20L, 5, 0),
                inv(2L, 10L, 5, 0),
                inv(2L, 20L, 2, 0)
        ));

        Long chosenWarehouse = routingService.routeWarehouse(items);
        assertThat(chosenWarehouse).isEqualTo(2L);
    }

    @Test
    @DisplayName("Cả hai kho đều đủ hàng: chọn kho có tổng tồn kho nhiều hơn")
    void routesToWarehouseWithHigherStock() {
        List<StockDecrementCommandDto> items = List.of(
                new StockDecrementCommandDto(10L, 1)
        );

        // Kho 1: còn 5 cái
        // Kho 2: còn 20 cái
        when(inventoryRepository.findBySkuIdIn(List.of(10L))).thenReturn(List.of(
                inv(1L, 10L, 5, 0),
                inv(2L, 10L, 25, 5) // available = 20
        ));

        Long chosenWarehouse = routingService.routeWarehouse(items);
        assertThat(chosenWarehouse).isEqualTo(2L);
    }

    @Test
    @DisplayName("Không có kho nào đủ hàng cho tất cả sản phẩm: ném InvalidRequestException")
    void throwsWhenNoWarehouseCanFulfill() {
        List<StockDecrementCommandDto> items = List.of(
                new StockDecrementCommandDto(10L, 5),
                new StockDecrementCommandDto(20L, 5)
        );

        // Kho 1: chỉ đủ SKU 10
        // Kho 2: chỉ đủ SKU 20
        when(inventoryRepository.findBySkuIdIn(List.of(10L, 20L))).thenReturn(List.of(
                inv(1L, 10L, 10, 0),
                inv(1L, 20L, 2, 0),
                inv(2L, 10L, 1, 0),
                inv(2L, 20L, 10, 0)
        ));

        assertThatThrownBy(() -> routingService.routeWarehouse(items))
                .isInstanceOf(InvalidRequestException.class);
    }
}
