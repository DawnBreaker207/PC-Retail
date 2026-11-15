package com.dawn.catalog.port.in;

import com.dawn.catalog.dto.SkuCompareResponse;
import com.dawn.catalog.dto.SkuDetailDto;
import com.dawn.catalog.dto.SkuSummaryDto;
import com.dawn.common.response.CursorPage;
import com.dawn.common.response.CursorResult;
import com.dawn.common.response.ResponsePage;

import java.math.BigDecimal;
import java.util.List;

public interface QuerySkuUseCase {

    SkuDetailDto getById(Long id);

    SkuDetailDto getBySlug(String slug);

    ResponsePage<SkuSummaryDto> search(int page, int size,
                                       Long brandId, Long categoryId,
                                       BigDecimal minPrice, BigDecimal maxPrice,
                                       String searchTerm);

    CursorResult<SkuSummaryDto> browseFeed(String after, int limit,
                                           Long brandId, Long categoryId,
                                           BigDecimal minPrice, BigDecimal maxPrice,
                                           String searchTerm, String sort);

    CursorPage<SkuSummaryDto> searchCursor(Long cursor, int size,
                                           Long brandId, Long categoryId,
                                           BigDecimal minPrice, BigDecimal maxPrice,
                                           String searchTerm, String sort);

    List<SkuSummaryDto> searchKeyset(String keyword, Long lastId, int size);

    List<SkuCompareResponse> getSkusForCompare(List<Long> ids);
}
