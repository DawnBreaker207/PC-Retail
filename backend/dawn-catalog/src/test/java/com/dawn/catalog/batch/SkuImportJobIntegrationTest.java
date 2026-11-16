package com.dawn.catalog.batch;

import com.dawn.catalog.dto.SkuSummaryDto;
import com.dawn.catalog.entity.Sku;
import com.dawn.catalog.repository.SkuRepository;
import com.dawn.catalog.service.SkuQueryService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.batch.core.BatchStatus;
import org.springframework.batch.core.Job;
import org.springframework.batch.core.JobExecution;
import org.springframework.batch.core.JobParameters;
import org.springframework.batch.core.JobParametersBuilder;
import org.springframework.batch.core.launch.JobLauncher;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.io.File;
import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@Testcontainers
@TestPropertySource(properties = {
        "spring.config.import=optional:file:.env[.properties]",
        "spring.batch.job.enabled=false",
        "app.outbox.relay.enabled=false"
})
public class SkuImportJobIntegrationTest {

    @Container
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:16")
            .withDatabaseName("dawn_catalog_test")
            .withUsername("dawn")
            .withPassword("dawn");

    @DynamicPropertySource
    static void props(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", postgres::getJdbcUrl);
        registry.add("spring.datasource.username", postgres::getUsername);
        registry.add("spring.datasource.password", postgres::getPassword);
    }

    static {
        System.setProperty("jdk.xml.maxGeneralEntitySizeLimit", "0");
        System.setProperty("jdk.xml.entityExpansionLimit", "0");
        System.setProperty("jdk.xml.totalEntitySizeLimit", "0");
    }

    @Autowired
    private JobLauncher jobLauncher;

    @Autowired
    private Job skuImportBatchJob;

    @Autowired
    private SkuRepository skuRepository;

    @Autowired
    private SkuQueryService skuQueryService;

    @Test
    @DisplayName("Nạp toàn bộ 4,356 SKUs qua Spring Batch và đo lường tốc độ query")
    void testImportAndQueryPerformance() throws Exception {
        File file = new File("clean_skus_import.xlsx");
        assertThat(file).exists();

        // 1. Chạy Spring Batch Import Job
        JobParameters params = new JobParametersBuilder()
                .addString("filePath", file.getAbsolutePath())
                .addLong("timestamp", System.currentTimeMillis())
                .toJobParameters();

        long startImport = System.currentTimeMillis();
        JobExecution execution = jobLauncher.run(skuImportBatchJob, params);
        long importElapsed = System.currentTimeMillis() - startImport;

        System.out.println("================================================================");
        System.out.println(">>> [SPRING BATCH] IMPORT STATUS: " + execution.getStatus());
        System.out.println(">>> [SPRING BATCH] IMPORT TIME:   " + importElapsed + " ms (~" + (importElapsed / 1000.0) + "s)");
        System.out.println("================================================================");

        assertThat(execution.getStatus()).isEqualTo(BatchStatus.COMPLETED);

        long totalSkus = skuRepository.count();
        System.out.println(">>> TOTAL SKUS IN DATABASE: " + totalSkus);
        assertThat(totalSkus).isGreaterThanOrEqualTo(4300);

        // 2. Benchmark Query 1: Tìm kiếm theo từ khóa (Full Scan LIKE vs B-Tree)
        long t1 = System.nanoTime();
        var searchResult = skuQueryService.search(0, 20, null, null, null, null, "RTX 4070");
        long d1 = (System.nanoTime() - t1) / 1_000_000;
        System.out.println(">>> [QUERY BENCHMARK 1] Search 'RTX 4070' (Found " + searchResult.getContent().size() + " items): " + d1 + " ms");

        // 3. Benchmark Query 2: Lọc theo Category & Brand & Price Range
        long t2 = System.nanoTime();
        var filteredResult = skuQueryService.search(0, 20, 1L, 1L, BigDecimal.valueOf(1_000_000), BigDecimal.valueOf(20_000_000), null);
        long d2 = (System.nanoTime() - t2) / 1_000_000;
        System.out.println(">>> [QUERY BENCHMARK 2] Filter Category + Brand + Price (Found " + filteredResult.getContent().size() + " items): " + d2 + " ms");

        // 4. Benchmark Query 3: Cursor Pagination (browseFeed với limit 20)
        long t3 = System.nanoTime();
        var feedResult = skuQueryService.browseFeed(null, 20, null, null, null, null, null, "newest");
        long d3 = (System.nanoTime() - t3) / 1_000_000;
        System.out.println(">>> [QUERY BENCHMARK 3] Browse Feed Cursor Pagination (Found " + feedResult.getData().size() + " items): " + d3 + " ms");

        // 5. Benchmark Query 4: Sibling Variants Lookup (Variant Family Navigation)
        Sku sampleSku = skuRepository.findAll().stream().filter(s -> s.getGroupId() != null).findFirst().orElseThrow();
        long t4 = System.nanoTime();
        List<SkuSummaryDto> siblings = skuQueryService.getSiblings(sampleSku.getId());
        long d4 = (System.nanoTime() - t4) / 1_000_000;
        System.out.println(">>> [QUERY BENCHMARK 4] Sibling Variants for SKU " + sampleSku.getSkuCode() + " (Found " + siblings.size() + " siblings): " + d4 + " ms");

        // 6. Benchmark Query 5: Keyset Pagination (searchKeyset)
        long t5 = System.nanoTime();
        var keysetResult = skuQueryService.searchKeyset(null, null, 20);
        long d5 = (System.nanoTime() - t5) / 1_000_000;
        System.out.println(">>> [QUERY BENCHMARK 5] Keyset Pagination (Found " + keysetResult.size() + " items): " + d5 + " ms");

        System.out.println("================================================================");
        System.out.println(">>> ALL 5 BENCHMARKS COMPLETED. AVERAGE QUERY LATENCY: " + ((d1 + d2 + d3 + d4 + d5) / 5.0) + " ms");
        System.out.println("================================================================");
    }
}
