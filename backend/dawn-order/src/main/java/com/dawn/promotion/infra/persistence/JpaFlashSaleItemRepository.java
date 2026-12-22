package com.dawn.promotion.infra.persistence;

import com.dawn.promotion.entity.FlashSaleItem;
import com.dawn.promotion.port.out.FlashSaleItemPort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface JpaFlashSaleItemRepository extends JpaRepository<FlashSaleItem, Long>, FlashSaleItemPort {
    @Override
    List<FlashSaleItem> findByCampaignId(Long campaignId);
    @Override
    void deleteByCampaignId(Long campaignId);
}
