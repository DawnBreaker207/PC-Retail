package com.dawn.inventory.port.out;

import com.dawn.inventory.entity.StockReceipt;
import java.util.Optional;

public interface StockReceiptRepository {
    Optional<StockReceipt> findById(Long id);
    StockReceipt save(StockReceipt receipt);
}
