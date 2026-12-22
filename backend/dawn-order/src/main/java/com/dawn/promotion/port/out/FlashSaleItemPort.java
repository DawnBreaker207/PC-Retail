package com.dawn.promotion.port.out;

import com.dawn.promotion.entity.FlashSaleItem;
import java.util.List;

public interface FlashSaleItemPort {
    List<FlashSaleItem> findByCampaignId(Long campaignId);
    FlashSaleItem save(FlashSaleItem item);
    void deleteById(Long id);
    void deleteByCampaignId(Long campaignId);
}
