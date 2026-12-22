package com.dawn.inventory.service;

import com.dawn.inventory.dto.StockDecrementCommandDto;
import com.dawn.inventory.port.in.InventoryCacheUseCase;
import com.dawn.inventory.port.out.InventoryCachePort;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class InventoryCacheService implements InventoryCacheUseCase {

    private final InventoryCachePort cachePort;

    @Override
    public List<Long> decrementBatch(List<StockDecrementCommandDto> items) {
        return cachePort.decrementBatch(items);
    }

    @Override
    public void incrementBatch(List<StockDecrementCommandDto> items) {
        cachePort.incrementBatch(items);
    }
}
