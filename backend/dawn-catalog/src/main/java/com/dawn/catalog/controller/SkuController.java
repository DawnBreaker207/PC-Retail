package com.dawn.catalog.controller;

import com.dawn.catalog.controller.request.SkuCreatedRequest;
import com.dawn.catalog.controller.request.SkuUpdatedRequest;
import com.dawn.catalog.dto.SkuCompareResponse;
import com.dawn.catalog.dto.SkuDetailDto;
import com.dawn.catalog.dto.SkuSummaryDto;
import com.dawn.catalog.service.SkuCommandService;
import com.dawn.catalog.service.SkuQueryService;
import com.dawn.common.event.ClickstreamEvent;
import com.dawn.common.event.ClickstreamPublisher;
import com.dawn.common.response.CursorPage;
import com.dawn.common.response.CursorResult;
import com.dawn.common.response.ResponseObject;
import com.dawn.common.response.ResponsePage;
import com.dawn.common.security.AuthorizationConstants;
import com.dawn.common.utils.SecurityUtils;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/skus")
@RequiredArgsConstructor
@Validated
public class SkuController {
    private final SkuCommandService skuCommandService;
    private final SkuQueryService skuQueryService;
    private final ClickstreamPublisher clickstreamPublisher;
    private final com.dawn.catalog.repository.CategoryRepository categoryRepository;

    private static final java.util.Map<String, String> SLUG_FALLBACK = java.util.Map.of(
            "tai-nghe", "tai-nghe-gaming",
            "case-nguon-tan", "vo-may-tinh-case",
            "o-cung-ram", "ram",
            "loa-micro-webcam", "loa",
            "ghe-ban", "ghe-gaming",
            "phan-mem-mang", "thiet-bi-mang",
            "handheld-console", "may-choi-game-cam-tay",
            "phu-kien", "phu-kien-pc"
    );

    private Long resolveCategoryId(Long categoryId, String category) {
        if (categoryId != null) return categoryId;
        if (category == null || category.isBlank()) return null;
        try {
            return Long.parseLong(category);
        } catch (NumberFormatException e) {
            String targetSlug = SLUG_FALLBACK.getOrDefault(category, category);
            return categoryRepository.findBySlugAndDeletedAtIsNull(targetSlug)
                    .map(com.dawn.catalog.entity.Category::getId)
                    .orElse(null);
        }
    }

    @GetMapping("")
    public ResponseObject<ResponsePage<SkuSummaryDto>> search(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") @Max(100) int size,
            @RequestParam(required = false) Long brandId,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) String search) {
        Long effectiveCategoryId = resolveCategoryId(categoryId, category);
        return ResponseObject.success(
                skuQueryService.search(page, size, brandId, effectiveCategoryId, minPrice, maxPrice, search));
    }

    @GetMapping(value = "", params = {"after"})
    public ResponseObject<CursorResult<SkuSummaryDto>> browseAfter(
            @RequestParam(name = "after") String after,
            @RequestParam(defaultValue = "20") @Max(100) int limit,
            @RequestParam(required = false) Long brandId,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "newest") String sort) {
        Long effectiveCategoryId = resolveCategoryId(categoryId, category);
        return ResponseObject.success(
                skuQueryService.browseFeed(after, limit, brandId, effectiveCategoryId, minPrice, maxPrice, search, sort));
    }

    @GetMapping(value = "", params = {"cursor"})
    public ResponseObject<CursorResult<SkuSummaryDto>> browseCursor(
            @RequestParam(name = "cursor") String cursor,
            @RequestParam(defaultValue = "20") @Max(100) int limit,
            @RequestParam(required = false) Long brandId,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "newest") String sort) {
        Long effectiveCategoryId = resolveCategoryId(categoryId, category);
        return ResponseObject.success(
                skuQueryService.browseFeed(cursor, limit, brandId, effectiveCategoryId, minPrice, maxPrice, search, sort));
    }

    @GetMapping("/feed")
    public ResponseObject<CursorResult<SkuSummaryDto>> feed(
            @RequestParam(required = false) String after,
            @RequestParam(defaultValue = "20") @Max(100) int limit,
            @RequestParam(required = false) Integer size,
            @RequestParam(required = false) Long brandId,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "newest") String sort) {
        int effectiveLimit = size != null ? size : limit;
        Long effectiveCategoryId = resolveCategoryId(categoryId, category);
        return ResponseObject.success(
                skuQueryService.browseFeed(after, effectiveLimit, brandId, effectiveCategoryId, minPrice, maxPrice, search, sort));
    }

    @GetMapping("/cursor")
    public ResponseObject<CursorPage<SkuSummaryDto>> searchCursor(
            @RequestParam(required = false) Long cursor,
            @RequestParam(defaultValue = "20") @Max(100) int size,
            @RequestParam(required = false) Long brandId,
            @RequestParam(required = false) Long categoryId,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) BigDecimal minPrice,
            @RequestParam(required = false) BigDecimal maxPrice,
            @RequestParam(required = false) String search,
            @RequestParam(defaultValue = "newest") String sort) {
        Long effectiveCategoryId = resolveCategoryId(categoryId, category);
        return ResponseObject.success(
                skuQueryService.searchCursor(cursor, size, brandId, effectiveCategoryId, minPrice, maxPrice, search, sort));
    }

    @GetMapping("/{id:\\d+}")
    public ResponseObject<SkuDetailDto> getDetail(@PathVariable Long id) {
        return ResponseObject.success(skuQueryService.getById(id));
    }

    @GetMapping("/slug/{slug}")
    public ResponseObject<SkuDetailDto> getBySlug(@PathVariable String slug) {
        return ResponseObject.success(skuQueryService.getBySlug(slug));
    }

    @GetMapping("/{id:\\d+}/siblings")
    public ResponseObject<List<SkuSummaryDto>> getSiblings(@PathVariable Long id) {
        return ResponseObject.success(skuQueryService.getSiblings(id));
    }

    @PostMapping("/{id:\\d+}/view")
    public void view(@PathVariable Long id,
                     @RequestBody(required = false) Map<String, Object> body) {
        Map<String, Object> safe = body == null ? Map.of() : body;
        clickstreamPublisher.publish(new ClickstreamEvent(
                SecurityUtils.getCurrentUserId(),
                id,
                (String) safe.get("componentCategory"),
                safe.get("price") == null ? null : new BigDecimal(safe.get("price").toString()),
                safe.get("specs") instanceof Map<?, ?> specs ? (Map<String, Object>) specs : Map.of()));
    }

    @PostMapping("")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public ResponseObject<SkuDetailDto> create(@Valid @RequestBody SkuCreatedRequest request) {
        return ResponseObject.created(skuCommandService.createSku(request));
    }

    @PutMapping("/{id}")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public ResponseObject<SkuDetailDto> update(
            @PathVariable Long id,
            @Valid @RequestBody SkuUpdatedRequest request) {
        return ResponseObject.success(skuCommandService.updateSku(id, request));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize(AuthorizationConstants.ADMIN_ONLY)
    public ResponseObject<Void> softDelete(@PathVariable Long id) {
        skuCommandService.softDeleteSku(id);
        return ResponseObject.deleted();
    }

    @GetMapping("/search/keyset")
    public ResponseObject<List<SkuSummaryDto>> searchKeyset(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) Long lastId,
            @RequestParam(defaultValue = "20") @Max(100) int size) {
        return ResponseObject.success(skuQueryService.searchKeyset(keyword, lastId, size));
    }

    @GetMapping("/compare")
    public ResponseObject<List<SkuCompareResponse>> compare(
            @RequestParam("ids") @NotEmpty @Size(min = 2, max = 4) List<Long> ids) {
        return ResponseObject.success(skuQueryService.getSkusForCompare(ids));
    }
}
