package com.dawn.catalog.port.out;

import com.dawn.common.contract.SkuPriceInfo;
import java.util.List;
import java.util.Map;
import java.util.Optional;

public interface CatalogSkuCachePort {
    Optional<Map<Long, SkuPriceInfo>> get(List<Long> skuIds);
    void put(List<Long> skuIds, Map<Long, SkuPriceInfo> details);
}
