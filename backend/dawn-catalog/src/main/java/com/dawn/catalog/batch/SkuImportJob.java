package com.dawn.catalog.batch;

import com.alibaba.excel.EasyExcel;
import com.alibaba.excel.context.AnalysisContext;
import com.alibaba.excel.event.AnalysisEventListener;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.batch.core.ExitStatus;
import org.springframework.batch.core.Job;
import org.springframework.batch.core.Step;
import org.springframework.batch.core.StepExecution;
import org.springframework.batch.core.StepExecutionListener;
import org.springframework.batch.core.configuration.annotation.StepScope;
import org.springframework.batch.core.job.builder.JobBuilder;
import org.springframework.batch.core.launch.support.RunIdIncrementer;
import org.springframework.batch.core.repository.JobRepository;
import org.springframework.batch.core.step.builder.StepBuilder;
import org.springframework.batch.item.ItemProcessor;
import org.springframework.batch.item.ItemReader;
import org.springframework.batch.item.ItemWriter;
import org.springframework.batch.item.database.builder.JdbcBatchItemWriterBuilder;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.transaction.PlatformTransactionManager;

import javax.sql.DataSource;
import java.io.FileInputStream;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;

@Slf4j
@Configuration
@RequiredArgsConstructor
public class SkuImportJob {

    static {
        System.setProperty("jdk.xml.maxGeneralEntitySizeLimit", "0");
        System.setProperty("jdk.xml.entityExpansionLimit", "0");
        System.setProperty("jdk.xml.totalEntitySizeLimit", "0");
    }

    private static final SkuImportRow POISON_PILL = new SkuImportRow();

    @Bean
    @StepScope
    public ItemReader<SkuImportRow> skuImportReader(
            @Value("#{jobParameters['filePath']}") String filePath) {
        BlockingQueue<SkuImportRow> queue = new LinkedBlockingQueue<>(5000);

        Thread producer = Thread.ofVirtual().start(() -> {
            try (FileInputStream fis = new FileInputStream(filePath)) {
                EasyExcel.read(fis, SkuImportRow.class, new AnalysisEventListener<SkuImportRow>() {
                    @Override
                    public void invoke(SkuImportRow row, AnalysisContext ctx) {
                        try {
                            queue.put(row);
                        } catch (InterruptedException e) {
                            Thread.currentThread().interrupt();
                        }
                    }

                    @Override
                    public void doAfterAllAnalysed(AnalysisContext ctx) {
                        try {
                            queue.put(POISON_PILL);
                        } catch (InterruptedException e) {
                            Thread.currentThread().interrupt();
                        }
                    }
                }).sheet().doRead();
            } catch (Exception e) {
                log.error("EasyExcel read error", e);
                try {
                    queue.put(POISON_PILL);
                } catch (InterruptedException ie) {
                    Thread.currentThread().interrupt();
                }
            }
        });

        return () -> {
            SkuImportRow row = queue.take();
            return row == POISON_PILL ? null : row;
        };
    }

    @Bean
    public ItemProcessor<SkuImportRow, SkuImportRow> skuImportProcessor() {
        return row -> {
            if (row.getSkuCode() == null || row.getSkuCode().isBlank()) return null;
            if (row.getPrice() == null || row.getPrice().signum() <= 0) return null;
            if (row.getSpecsJson() == null || row.getSpecsJson().isBlank()) {
                row.setSpecsJson("{}");
            }
            if (row.getAttributesJson() == null || row.getAttributesJson().isBlank()) {
                row.setAttributesJson("{}");
            }
            if (row.getImageUrlsJson() == null || row.getImageUrlsJson().isBlank()) {
                row.setImageUrlsJson("[]");
            }
            return row;
        };
    }

    @Bean
    public ItemWriter<SkuImportRow> skuImportWriter(DataSource dataSource) {
        return new JdbcBatchItemWriterBuilder<SkuImportRow>()
                .dataSource(dataSource)
                .sql("""
                        INSERT INTO sku (sku_code, group_id, barcode, name, description, price, cost_price, compare_at_price, warranty_months, weight_grams, slug, category_id, brand_id, specs, attributes, image_urls, status, created_at, updated_at)
                        VALUES (:skuCode, :groupId, :barcode, :name, :description, :price, :costPrice, :compareAtPrice, :warrantyMonths, :weightGrams,
                                lower(regexp_replace(:skuCode, '[^a-zA-Z0-9]', '-', 'g')),
                                (SELECT id FROM category WHERE LOWER(name) = LOWER(:categoryName) LIMIT 1),
                                (SELECT id FROM brand WHERE LOWER(name) = LOWER(:brandName) LIMIT 1),
                                CAST(COALESCE(NULLIF(:specsJson, ''), '{}') AS jsonb),
                                CAST(COALESCE(NULLIF(:attributesJson, ''), '{}') AS jsonb),
                                CAST(COALESCE(NULLIF(:imageUrlsJson, ''), '[]') AS jsonb),
                                'ACTIVE', now(), now())
                        ON CONFLICT (sku_code) DO UPDATE SET
                            group_id = EXCLUDED.group_id,
                            barcode = EXCLUDED.barcode,
                            name = EXCLUDED.name,
                            description = EXCLUDED.description,
                            price = EXCLUDED.price,
                            cost_price = EXCLUDED.cost_price,
                            compare_at_price = EXCLUDED.compare_at_price,
                            warranty_months = EXCLUDED.warranty_months,
                            weight_grams = EXCLUDED.weight_grams,
                            category_id = EXCLUDED.category_id,
                            brand_id = EXCLUDED.brand_id,
                            specs = EXCLUDED.specs,
                            attributes = EXCLUDED.attributes,
                            image_urls = EXCLUDED.image_urls,
                            updated_at = now()
                        """)
                .beanMapped()
                .build();
    }

    @Bean
    public StepExecutionListener skuImportStepListener(DataSource dataSource) {
        return new StepExecutionListener() {
            @Override
            public ExitStatus afterStep(StepExecution stepExecution) {
                if (ExitStatus.COMPLETED.getExitCode().equals(stepExecution.getExitStatus().getExitCode())) {
                    log.info("Sku import step completed. Executing ANALYZE sku to refresh PostgreSQL statistics...");
                    try (var conn = dataSource.getConnection();
                         var stmt = conn.createStatement()) {
                        stmt.execute("ANALYZE sku");
                        log.info("ANALYZE sku executed successfully.");
                    } catch (Exception e) {
                        log.error("Failed to execute ANALYZE sku", e);
                    }
                }
                return stepExecution.getExitStatus();
            }
        };
    }

    @Bean
    public Step skuImportStep(JobRepository jobRepository,
                              PlatformTransactionManager txManager,
                              ItemReader<SkuImportRow> skuImportReader,
                              ItemProcessor<SkuImportRow, SkuImportRow> skuImportProcessor,
                              ItemWriter<SkuImportRow> skuImportWriter,
                              StepExecutionListener skuImportStepListener) {
        return new StepBuilder("skuImportStep", jobRepository)
                .<SkuImportRow, SkuImportRow>chunk(500, txManager)
                .reader(skuImportReader)
                .processor(skuImportProcessor)
                .writer(skuImportWriter)
                .listener(skuImportStepListener)
                .faultTolerant()
                .skip(Exception.class)
                .skipLimit(1000)
                .build();
    }

    @Bean
    public Job skuImportBatchJob(JobRepository jobRepository, Step skuImportStep) {
        return new JobBuilder("skuImportJob", jobRepository)
                .incrementer(new RunIdIncrementer())
                .start(skuImportStep)
                .build();
    }
}
