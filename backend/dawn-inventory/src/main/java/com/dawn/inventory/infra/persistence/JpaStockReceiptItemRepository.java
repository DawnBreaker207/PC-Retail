package com.dawn.inventory.infra.persistence;

import com.dawn.inventory.entity.StockReceiptItem;
import com.dawn.inventory.port.out.StockReceiptItemRepository;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface JpaStockReceiptItemRepository extends JpaRepository<StockReceiptItem, Long>, StockReceiptItemRepository {
    @Override
    List<StockReceiptItem> findByReceiptId(Long receiptId);
}
