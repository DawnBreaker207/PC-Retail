package com.dawn.common.persistence;

import java.io.BufferedWriter;
import java.io.IOException;
import java.io.OutputStream;
import java.io.OutputStreamWriter;
import java.nio.charset.StandardCharsets;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.util.function.Function;
import org.springframework.jdbc.core.JdbcTemplate;

/**
 * O(1)-heap streaming CSV exporter backed by a PostgreSQL cursor ({@code fetchSize}).
 * Also neutralizes CSV Formula Injection (OWASP) when formatting values.
 */
public class JdbcStreamExporter {

    private static final int DEFAULT_FETCH_SIZE = 500;
    private final JdbcTemplate jdbcTemplate;

    public JdbcStreamExporter(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    public void streamLines(
            String sql,
            OutputStream output,
            Function<ResultSet, String> rowFormatter,
            Object... args) throws IOException {
        jdbcTemplate.setFetchSize(DEFAULT_FETCH_SIZE);
        try (var writer = new BufferedWriter(new OutputStreamWriter(output, StandardCharsets.UTF_8))) {
            jdbcTemplate.query(sql, rs -> {
                try {
                    writer.write(rowFormatter.apply(rs));
                    writer.newLine();
                } catch (IOException ex) {
                    throw new IllegalStateException("Failed streaming export row", ex);
                }
            }, args);
            writer.flush();
        } catch (IllegalStateException ex) {
            if (ex.getCause() instanceof IOException io) {
                throw io;
            }
            throw ex;
        }
    }

    /**
     * Escapes a CSV cell and neutralizes spreadsheet formula injection by prefixing
     * leading {@code =}, {@code +}, {@code -}, {@code @}, tab, or CR characters with {@code '}.
     */
    public static String escapeCsv(String value) {
        if (value == null) {
            return "";
        }
        String safe = value;
        if (!safe.isEmpty()) {
            char first = safe.charAt(0);
            if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t' || first == '\r') {
                safe = "'" + safe;
            }
        }
        String escaped = safe.replace("\"", "\"\"");
        if (escaped.contains(",") || escaped.contains("\n") || escaped.contains("\r") || escaped.contains("\"")) {
            return "\"" + escaped + "\"";
        }
        return escaped;
    }

    public static String safeString(ResultSet rs, String column) throws SQLException {
        return escapeCsv(rs.getString(column));
    }
}
