package com.dawn.order.infra.remote;

import com.dawn.common.contract.StockDecrementCommand;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

class InventoryFeignClientFallbackTest {

    private InventoryFeignClientFallback fallback;

    @BeforeEach
    void setUp() {
        fallback = new InventoryFeignClientFallback();
    }

    @Test
    void decrementBatch_returnsAllSkuIdsAsFailedOnOutage() {
        List<StockDecrementCommand> items = List.of(
                new StockDecrementCommand(101L, 2),
                new StockDecrementCommand(102L, 5)
        );

        List<Long> failedSkus = fallback.decrementBatch(items);

        assertNotNull(failedSkus);
        assertEquals(2, failedSkus.size());
        assertTrue(failedSkus.contains(101L));
        assertTrue(failedSkus.contains(102L));
    }

    @Test
    void available_returnsZeroOnOutage() {
        Integer available = fallback.available(999L);
        assertEquals(0, available);
    }

    @Test
    void routeWarehouse_returnsNullOnOutage() {
        Long warehouseId = fallback.routeWarehouse(List.of(new StockDecrementCommand(101L, 1)));
        assertNull(warehouseId);
    }

    @Test
    void voidMethods_doNotThrowOnOutage() {
        List<StockDecrementCommand> items = List.of(new StockDecrementCommand(101L, 1));
        assertDoesNotThrow(() -> fallback.incrementBatch(items));
        assertDoesNotThrow(() -> fallback.reserve(items, 1L));
        assertDoesNotThrow(() -> fallback.release(items, 1L));
        assertDoesNotThrow(() -> fallback.deduct(items, 1L));
        assertDoesNotThrow(() -> fallback.restock(items, 1L));
    }
}
