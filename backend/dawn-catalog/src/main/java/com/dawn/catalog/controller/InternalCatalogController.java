package com.dawn.catalog.controller;

import com.dawn.catalog.service.CatalogQueryService;
import com.dawn.common.contract.SkuPriceInfo;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

/** API nội bộ cho order-service/cart; bảo vệ bằng X-Internal-Token. */
@RestController
@RequestMapping("/internal/catalog")
@RequiredArgsConstructor
public class InternalCatalogController {

    private final CatalogQueryService catalogQueryService;

    @PostMapping("/prices")
    public Map<Long, BigDecimal> prices(@RequestBody List<Long> skuIds) {
        return catalogQueryService.getPricesMap(skuIds);
    }

    @PostMapping("/names")
    public Map<Long, String> names(@RequestBody List<Long> skuIds) {
        return catalogQueryService.getNamesMap(skuIds);
    }

    @PostMapping("/details")
    public Map<Long, SkuPriceInfo> details(@RequestBody List<Long> skuIds) {
        return catalogQueryService.getSkuDetailsMap(skuIds);
    }
}
