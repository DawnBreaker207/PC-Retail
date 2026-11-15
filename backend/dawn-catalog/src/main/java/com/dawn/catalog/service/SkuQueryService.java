package com.dawn.catalog.service;

import com.dawn.catalog.dto.SkuCompareResponse;
import com.dawn.catalog.dto.SkuDetailDto;
import com.dawn.catalog.dto.SkuSummaryDto;
import com.dawn.catalog.entity.Sku;
import com.dawn.catalog.entity.enums.SkuStatus;
import com.dawn.catalog.port.in.QuerySkuUseCase;
import com.dawn.catalog.repository.SkuRepository;
import com.dawn.common.exception.wrapper.InvalidRequestException;
import com.dawn.common.exception.wrapper.ResourceNotFoundException;
import com.dawn.common.message.Message;
import com.dawn.common.response.CursorPage;
import com.dawn.common.response.CursorResult;
import com.dawn.common.response.ResponsePage;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;

@Service
@RequiredArgsConstructor
@Slf4j
public class SkuQueryService implements QuerySkuUseCase {

    private final SkuRepository skuRepository;

    @Override
    @Transactional(readOnly = true)
    public SkuDetailDto getById(Long id) {
        Sku sku = skuRepository.findByIdAndDeletedAtIsNull(id)
                .orElseThrow(() -> new ResourceNotFoundException(Message.format(Message.Catalog.SKU_NOT_FOUND, id)));
        return toDetail(sku);
    }

    @Override
    @Transactional(readOnly = true)
    public SkuDetailDto getBySlug(String slug) {
        Sku sku = skuRepository.findFirstBySlugIgnoreCaseAndDeletedAtIsNull(slug)
                .or(() -> skuRepository.findBySlugAndDeletedAtIsNull(slug))
                .orElseThrow(() -> new ResourceNotFoundException("SKU not found for slug: " + slug));
        return toDetail(sku);
    }

    @Transactional(readOnly = true)
    public List<SkuSummaryDto> getSiblings(Long id) {
        Sku current = skuRepository.findByIdAndDeletedAtIsNull(id).orElse(null);
        if (current == null || current.getGroupId() == null || current.getGroupId().isBlank()) {
            return List.of();
        }
        return skuRepository.findByGroupIdAndDeletedAtIsNull(current.getGroupId()).stream()
                .filter(s -> s.getStatus() == SkuStatus.ACTIVE)
                .map(this::toSummary)
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public ResponsePage<SkuSummaryDto> search(
            int page, int size,
            Long brandId, Long categoryId,
            BigDecimal minPrice, BigDecimal maxPrice,
            String searchTerm) {

        Pageable pageable = PageRequest.of(page, size, Sort.by("createdAt").descending());
        Specification<Sku> spec = buildSpec(brandId, categoryId, minPrice, maxPrice, searchTerm, false);
        Page<Sku> result = skuRepository.findAll(spec, pageable);

        return ResponsePage.of(result.map(this::toSummary));
    }

    @Override
    @Transactional(readOnly = true)
    public CursorResult<SkuSummaryDto> browseFeed(
            String after, int limit,
            Long brandId, Long categoryId,
            BigDecimal minPrice, BigDecimal maxPrice,
            String searchTerm, String sort) {

        int safeLimit = Math.max(1, Math.min(limit, 100));
        KeysetCursor cursor = decodeCursor(after);

        Specification<Sku> spec = buildKeysetSpec(cursor, brandId, categoryId, minPrice, maxPrice, searchTerm, sort);
        List<Sku> batch = skuRepository.findBy(spec, q -> q.limit(safeLimit + 1).all());

        boolean hasMore = batch.size() > safeLimit;
        List<Sku> content = hasMore ? batch.subList(0, safeLimit) : batch;

        String nextCursor = null;
        if (hasMore && !content.isEmpty()) {
            Sku last = content.get(content.size() - 1);
            boolean isPriceSort = "price-asc".equalsIgnoreCase(sort) || "price-desc".equalsIgnoreCase(sort);
            nextCursor = encodeCursor(isPriceSort ? last.getPrice() : null, last.getId());
        }

        List<SkuSummaryDto> items = content.stream().map(this::toSummary).toList();
        return CursorResult.of(items, nextCursor, hasMore);
    }

    @Override
    @Transactional(readOnly = true)
    public CursorPage<SkuSummaryDto> searchCursor(
            Long cursor, int size,
            Long brandId, Long categoryId,
            BigDecimal minPrice, BigDecimal maxPrice,
            String searchTerm, String sort) {
        String afterToken = cursor != null ? cursor.toString() : null;
        CursorResult<SkuSummaryDto> result = browseFeed(afterToken, size, brandId, categoryId, minPrice, maxPrice, searchTerm, sort);
        Long nextLongCursor = null;
        if (result.getNextCursor() != null) {
            KeysetCursor decoded = decodeCursor(result.getNextCursor());
            if (decoded != null) {
                nextLongCursor = decoded.id();
            }
        }
        return CursorPage.of(result.getData(), nextLongCursor, result.isHasMore(), 0L);
    }

    private Specification<Sku> buildKeysetSpec(
            KeysetCursor cursor,
            Long brandId, Long categoryId,
            BigDecimal minPrice, BigDecimal maxPrice,
            String searchTerm, String sort) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.isNull(root.get("deletedAt")));
            predicates.add(cb.equal(root.get("status"), SkuStatus.ACTIVE));

            if (brandId != null) {
                predicates.add(cb.equal(root.get("brandId"), brandId));
            }
            if (categoryId != null) {
                predicates.add(cb.equal(root.get("categoryId"), categoryId));
            }
            if (minPrice != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("price"), minPrice));
            }
            if (maxPrice != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("price"), maxPrice));
            }
            if (StringUtils.hasText(searchTerm)) {
                String escaped = searchTerm.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
                predicates.add(cb.like(cb.lower(root.get("name")), "%" + escaped.toLowerCase() + "%", '\\'));
            }

            if (cursor != null && cursor.id() != null) {
                if ("price-asc".equalsIgnoreCase(sort)) {
                    if (cursor.price() != null) {
                        Predicate higherPrice = cb.greaterThan(root.get("price"), cursor.price());
                        Predicate samePriceHigherId = cb.and(
                                cb.equal(root.get("price"), cursor.price()),
                                cb.greaterThan(root.get("id"), cursor.id())
                        );
                        predicates.add(cb.or(higherPrice, samePriceHigherId));
                    } else {
                        predicates.add(cb.greaterThan(root.get("id"), cursor.id()));
                    }
                } else if ("price-desc".equalsIgnoreCase(sort)) {
                    if (cursor.price() != null) {
                        Predicate lowerPrice = cb.lessThan(root.get("price"), cursor.price());
                        Predicate samePriceLowerId = cb.and(
                                cb.equal(root.get("price"), cursor.price()),
                                cb.lessThan(root.get("id"), cursor.id())
                        );
                        predicates.add(cb.or(lowerPrice, samePriceLowerId));
                    } else {
                        predicates.add(cb.lessThan(root.get("id"), cursor.id()));
                    }
                } else {
                    predicates.add(cb.lessThan(root.get("id"), cursor.id()));
                }
            }

            if ("price-asc".equalsIgnoreCase(sort)) {
                query.orderBy(cb.asc(root.get("price")), cb.asc(root.get("id")));
            } else if ("price-desc".equalsIgnoreCase(sort)) {
                query.orderBy(cb.desc(root.get("price")), cb.desc(root.get("id")));
            } else {
                query.orderBy(cb.desc(root.get("id")));
            }

            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private record KeysetCursor(BigDecimal price, Long id) {}

    private KeysetCursor decodeCursor(String cursorStr) {
        if (!StringUtils.hasText(cursorStr)) {
            return null;
        }
        try {
            byte[] decodedBytes = Base64.getUrlDecoder().decode(cursorStr);
            String decoded = new String(decodedBytes, StandardCharsets.UTF_8);
            BigDecimal price = null;
            Long id = null;
            for (String part : decoded.split(";")) {
                if (part.startsWith("p:")) {
                    price = new BigDecimal(part.substring(2));
                } else if (part.startsWith("i:")) {
                    id = Long.parseLong(part.substring(2));
                }
            }
            if (id != null) {
                return new KeysetCursor(price, id);
            }
        } catch (Exception ignored) {
            // Fallback for plain numeric string cursor
        }
        try {
            return new KeysetCursor(null, Long.parseLong(cursorStr));
        } catch (Exception e) {
            return null;
        }
    }

    private String encodeCursor(BigDecimal price, Long id) {
        if (id == null) return null;
        String payload = (price != null ? "p:" + price.toPlainString() + ";" : "") + "i:" + id;
        return Base64.getUrlEncoder().withoutPadding().encodeToString(payload.getBytes(StandardCharsets.UTF_8));
    }

    @Override
    @Transactional(readOnly = true)
    public List<SkuSummaryDto> searchKeyset(String keyword, Long lastId, int size) {
        int safeSize = Math.min(size, 100);
        Specification<Sku> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.isNull(root.get("deletedAt")));
            predicates.add(cb.equal(root.get("status"), SkuStatus.ACTIVE));
            if (lastId != null) {
                predicates.add(cb.greaterThan(root.get("id"), lastId));
            }
            if (StringUtils.hasText(keyword)) {
                String escaped = keyword.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
                predicates.add(cb.like(cb.lower(root.get("name")), "%" + escaped.toLowerCase() + "%", '\\'));
            }
            query.orderBy(cb.asc(root.get("id")));
            return cb.and(predicates.toArray(new Predicate[0]));
        };
        return skuRepository.findAll(spec, PageRequest.of(0, safeSize)).map(this::toSummary).toList();
    }

    @Override
    @Transactional(readOnly = true)
    public List<SkuCompareResponse> getSkusForCompare(List<Long> ids) {
        List<Sku> skus = skuRepository.findAllActiveByIds(ids);
        if (skus.isEmpty()) return List.of();

        long distinctCategories = skus.stream()
                .map(Sku::getCategoryId)
                .distinct()
                .count();

        if (distinctCategories > 1) {
            throw new InvalidRequestException(Message.Catalog.SKU_CATEGORY_MISMATCH);
        }

        return skus.stream().map(sku -> new SkuCompareResponse(
                        sku.getId(),
                        sku.getName(),
                        sku.getSlug(),
                        sku.getPrice(),
                        sku.getImageUrls() != null && !sku.getImageUrls().isEmpty()
                                ? sku.getImageUrls().getFirst()
                                : null,
                        sku.getSpecs()))
                .toList();
    }

    // --- Private helpers ---

    private Specification<Sku> buildSpec(
            Long brandId, Long categoryId,
            BigDecimal minPrice, BigDecimal maxPrice,
            String search, boolean includeNonActive) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.isNull(root.get("deletedAt")));
            if (!includeNonActive) {
                predicates.add(cb.equal(root.get("status"), SkuStatus.ACTIVE));
            }
            if (brandId != null) {
                predicates.add(cb.equal(root.get("brandId"), brandId));
            }
            if (categoryId != null) {
                predicates.add(cb.equal(root.get("categoryId"), categoryId));
            }
            if (minPrice != null) {
                predicates.add(cb.greaterThanOrEqualTo(root.get("price"), minPrice));
            }
            if (maxPrice != null) {
                predicates.add(cb.lessThanOrEqualTo(root.get("price"), maxPrice));
            }
            if (StringUtils.hasText(search)) {
                String escaped = search.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
                predicates.add(cb.like(
                        cb.lower(root.get("name")),
                        "%" + escaped.toLowerCase() + "%",
                        '\\'
                ));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };
    }

    private SkuSummaryDto toSummary(Sku sku) {
        String primaryImage = sku.getImageUrls() != null && !sku.getImageUrls().isEmpty()
                ? sku.getImageUrls().get(0) : null;
        return new SkuSummaryDto(sku.getId(), sku.getSkuCode(), sku.getName(),
                sku.getSlug(), sku.getPrice(), sku.getStatus(),
                primaryImage, sku.getBrandId(), sku.getCategoryId());
    }

    private SkuDetailDto toDetail(Sku sku) {
        return new SkuDetailDto(sku.getId(), sku.getSkuCode(), sku.getName(),
                sku.getSlug(), sku.getDescription(), sku.getPrice(),
                sku.getStatus(), sku.getProductType(),
                sku.getAttributes(), sku.getSpecs(), sku.getImageUrls(),
                sku.getBrandId(), sku.getCategoryId(),
                null,
                sku.getGroupId(), sku.getBarcode(), sku.getCompareAtPrice(),
                sku.getWarrantyMonths(), sku.getWeightGrams()
        );
    }
}
