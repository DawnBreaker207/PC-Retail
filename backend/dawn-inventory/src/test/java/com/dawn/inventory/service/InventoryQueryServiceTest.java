package com.dawn.inventory.service;

import com.dawn.inventory.entity.Inventory;
import com.dawn.inventory.infra.persistence.JpaInventoryRepository;
import com.dawn.inventory.infra.persistence.JpaInventoryTransactionRepository;
import com.dawn.inventory.port.out.InventoryCachePort;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class InventoryQueryServiceTest {

    @Mock
    JpaInventoryRepository inventoryRepository;
    @Mock
    JpaInventoryTransactionRepository transactionRepository;
    @Mock
    InventoryCachePort cachePort;

    InventoryQueryService service;

    @BeforeEach
    void setUp() {
        service = new InventoryQueryService(inventoryRepository, transactionRepository, cachePort);
    }

    private Inventory inv(int stock, int reserved) {
        return Inventory.builder().skuId(2L).stockQuantity(stock).reservedQuantity(reserved).build();
    }

    @Test
    @DisplayName("Lấy tồn kho khả dụng tổng hợp đa kho")
    void getAvailableQuantity_aggregatesWarehouseStock() {
        when(inventoryRepository.findBySkuIdIn(List.of(2L))).thenReturn(List.of(
                Inventory.builder().skuId(2L).stockQuantity(10).reservedQuantity(4).build(),
                Inventory.builder().skuId(2L).stockQuantity(5).reservedQuantity(1).build()
        ));

        // (10 - 4) + (5 - 1) = 6 + 4 = 10
        assertThat(service.getAvailableQuantity(2L)).isEqualTo(10);
    }

    @Test
    @DisplayName("Tồn kho trống: trả về 0")
    void getAvailableQuantity_empty_returnsZero() {
        when(inventoryRepository.findBySkuIdIn(List.of(99L))).thenReturn(List.of());

        assertThat(service.getAvailableQuantity(99L)).isZero();
    }

    @Test
    @DisplayName("getBySkuId tìm thấy kho: trả về Dto")
    void getBySkuId_found() {
        when(inventoryRepository.findBySkuId(2L)).thenReturn(Optional.of(inv(10, 4)));

        var dto = service.getBySkuId(2L);
        assertThat(dto.skuId()).isEqualTo(2L);
        assertThat(dto.availableQuantity()).isEqualTo(6);
    }

    @Test
    @DisplayName("getBySkuId không tìm thấy: ném ResourceNotFoundException")
    void getBySkuId_notFound_throwsException() {
        when(inventoryRepository.findBySkuId(99L)).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.getBySkuId(99L))
                .isInstanceOf(com.dawn.common.exception.wrapper.ResourceNotFoundException.class);
    }
}
