package com.dawn.ai.infra.persistence;

import com.dawn.ai.dto.EmbeddingSearchResult;
import com.dawn.ai.dto.SkuEmbeddingSourceDto;
import com.dawn.ai.entity.ProductEmbedding;
import com.dawn.ai.port.out.EmbeddingPort;
import com.dawn.ai.vectorizer.ProductSpecVectorizer;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.util.List;
import java.util.Map;

@Component
@RequiredArgsConstructor
@Slf4j
public class PgvectorEmbeddingAdapter implements EmbeddingPort {

    private final JpaProductEmbeddingRepository repository;
    private final ProductSpecVectorizer vectorizer;
    private final JdbcTemplate jdbcTemplate;
    private final RestTemplate restTemplate;

    @Value("${app.services.catalog-url:http://localhost:8084}")
    private String catalogBaseUrl;

    @Override
    public void generateAndSave(Long skuId) {
        SkuEmbeddingSourceDto source = fetchSkuSource(skuId);
        long price = fetchPrice(skuId);

        float[] vector = vectorizer.vectorize(skuId, price, source.categoryName(), source.specs());

        ProductEmbedding pe = repository.findBySkuId(skuId)
                .orElseGet(ProductEmbedding::new);
        pe.setSkuId(skuId);
        pe.setEmbedding(vector);
        pe.setEmbeddingText(source.toEmbeddingText());
        pe.setModelVersion("spec-v1");
        repository.save(pe);

        log.debug("Saved spec vector for SKU {}", skuId);
    }

    @Override
    public void generateBatch() {
        // Query known SKU IDs from local product_embedding table or active projections
        List<Long> skuIds = repository.findAll().stream()
                .map(ProductEmbedding::getSkuId)
                .toList();
        int ok = 0, fail = 0;
        for (Long skuId : skuIds) {
            try {
                generateAndSave(skuId);
                ok++;
            } catch (Exception e) {
                log.warn("Spec vector batch skipped SKU {}: {}", skuId, e.getMessage());
                fail++;
            }
        }
        log.info("Spec vector batch complete: {} ok, {} failed", ok, fail);
    }

    @Override
    public List<EmbeddingSearchResult> findSimilarByVector(Long skuId, int limit) {
        int safeLimit = Math.min(Math.max(limit, 1), 20);
        String sql = """
                SELECT sku_id, 1 - (embedding <=> (SELECT embedding FROM product_embedding WHERE sku_id = ?)) AS similarity
                FROM product_embedding
                WHERE sku_id <> ?
                  AND embedding IS NOT NULL
                ORDER BY embedding <=> (SELECT embedding FROM product_embedding WHERE sku_id = ?)
                LIMIT ?
                """;
        return jdbcTemplate.query(sql,
                (rs, rowNum) -> new EmbeddingSearchResult(rs.getLong("sku_id"), rs.getDouble("similarity")),
                skuId, skuId, skuId, safeLimit);
    }

    @SuppressWarnings("unchecked")
    private SkuEmbeddingSourceDto fetchSkuSource(Long skuId) {
        try {
            String url = catalogBaseUrl + "/api/v1/skus/" + skuId;
            Map<String, Object> resp = restTemplate.getForObject(url, Map.class);
            if (resp != null && resp.get("data") instanceof Map<?, ?> dataMap) {
                Map<String, Object> data = (Map<String, Object>) dataMap;
                return new SkuEmbeddingSourceDto(
                        skuId,
                        (String) data.get("name"),
                        (String) data.get("categoryName"),
                        (String) data.get("brandName"),
                        (String) data.get("description"),
                        data.get("specs") != null ? data.get("specs").toString() : "{}"
                );
            }
        } catch (Exception e) {
            log.warn("REST call to catalog service for SKU {} failed: {}", skuId, e.getMessage());
        }

        // Autonomous Read-Model Fallback: use existing local embedding text if present
        return repository.findBySkuId(skuId)
                .map(pe -> new SkuEmbeddingSourceDto(skuId, pe.getEmbeddingText(), "", "", "", "{}"))
                .orElseGet(() -> new SkuEmbeddingSourceDto(skuId, "SKU-" + skuId, "", "", "", "{}"));
    }

    @SuppressWarnings("unchecked")
    private long fetchPrice(Long skuId) {
        try {
            String url = catalogBaseUrl + "/api/v1/skus/" + skuId;
            Map<String, Object> resp = restTemplate.getForObject(url, Map.class);
            if (resp != null && resp.get("data") instanceof Map<?, ?> dataMap) {
                Object priceObj = ((Map<String, Object>) dataMap).get("price");
                if (priceObj instanceof Number n) {
                    return n.longValue();
                }
            }
        } catch (Exception e) {
            log.debug("REST call to fetch price for SKU {} failed, default to 0: {}", skuId, e.getMessage());
        }
        return 0L;
    }
}
