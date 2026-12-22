package com.dawn.inventory.port.in;

import com.dawn.inventory.dto.StockDecrementCommandDto;
import java.util.List;

public interface InventoryCacheUseCase {
    List<Long> decrementBatch(List<StockDecrementCommandDto> items);
    void incrementBatch(List<StockDecrementCommandDto> items);
}
