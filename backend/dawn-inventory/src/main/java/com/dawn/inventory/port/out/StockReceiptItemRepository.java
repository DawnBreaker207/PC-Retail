package com.dawn.inventory.port.out;

import com.dawn.inventory.entity.StockReceiptItem;
import java.util.List;

public interface StockReceiptItemRepository {
    List<StockReceiptItem> findByReceiptId(Long receiptId);
    StockReceiptItem save(StockReceiptItem item);
}
