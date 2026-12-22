package com.dawn.common.persistence;

import java.util.regex.Pattern;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Transactional;

/**
 * Generic chunked purge helper using {@code FOR UPDATE SKIP LOCKED} to delete
 * expired rows (e.g. {@code outbox_events}, {@code processed_events}, {@code dead_letter_records})
 * without long table locks or WAL spikes on PostgreSQL.
 *
 * <p>Table and column identifiers are strictly validated against {@code ^[a-z_][a-z0-9_]*$}
 * and must always come from trusted server constants (never user input).
 */
public class ChunkedPurgeSupport {

    private static final Pattern SAFE_IDENTIFIER = Pattern.compile("^[a-z_][a-z0-9_]*$");
    private static final int MAX_BATCH_SIZE = 5000;

    private final JdbcClient jdbc;

    public ChunkedPurgeSupport(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional
    public int purgeOlderThanDays(
            String tableName,
            String idColumn,
            String timestampColumn,
            int retentionDays,
            int batchSize) {
        String table = requireIdentifier(tableName, "tableName");
        String idCol = requireIdentifier(idColumn, "idColumn");
        String tsCol = requireIdentifier(timestampColumn, "timestampColumn");
        int safeDays = Math.max(1, retentionDays);
        int safeLimit = clampBatch(batchSize);

        String sql = """
                WITH batch AS (
                    SELECT %s
                    FROM %s
                    WHERE %s < statement_timestamp() - make_interval(days => :days)
                    LIMIT :limit
                    FOR UPDATE SKIP LOCKED
                )
                DELETE FROM %s t
                USING batch
                WHERE t.%s = batch.%s
                """.formatted(idCol, table, tsCol, table, idCol, idCol);

        return jdbc.sql(sql)
                .param("days", safeDays)
                .param("limit", safeLimit)
                .update();
    }

    static String requireIdentifier(String identifier, String paramName) {
        if (identifier == null || !SAFE_IDENTIFIER.matcher(identifier).matches()) {
            throw new IllegalArgumentException("Invalid SQL identifier for " + paramName + ": " + identifier);
        }
        return identifier;
    }

    static int clampBatch(int batchSize) {
        return Math.min(MAX_BATCH_SIZE, Math.max(1, batchSize));
    }
}
