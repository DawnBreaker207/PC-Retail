package com.dawn.promotion.port.out;

import com.dawn.promotion.entity.FlashSaleCampaign;
import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface FlashSaleCampaignPort {
    Optional<FlashSaleCampaign> findById(Long id);
    FlashSaleCampaign save(FlashSaleCampaign campaign);
    void deleteById(Long id);
    List<FlashSaleCampaign> findAll();
    int activeCampaigns(Instant now);
    int endCampaigns(Instant now);
}
