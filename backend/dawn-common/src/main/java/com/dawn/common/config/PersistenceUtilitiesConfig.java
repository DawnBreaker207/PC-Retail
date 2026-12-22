package com.dawn.common.config;

import com.dawn.common.lock.PostgresAdvisoryLockService;
import com.dawn.common.persistence.ChunkedPurgeSupport;
import org.springframework.boot.autoconfigure.condition.ConditionalOnBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.core.simple.JdbcClient;

/**
 * Registers PostgreSQL advisory lock and chunked purge utilities whenever a {@link JdbcClient} is available.
 */
@Configuration
@ConditionalOnBean(JdbcClient.class)
public class PersistenceUtilitiesConfig {

    @Bean
    @ConditionalOnMissingBean
    public ChunkedPurgeSupport chunkedPurgeSupport(JdbcClient jdbcClient) {
        return new ChunkedPurgeSupport(jdbcClient);
    }

    @Bean
    @ConditionalOnMissingBean
    public PostgresAdvisoryLockService postgresAdvisoryLockService(JdbcClient jdbcClient) {
        return new PostgresAdvisoryLockService(jdbcClient);
    }
}
