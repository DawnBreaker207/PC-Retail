package com.dawn.common.persistence;

import java.util.List;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class PersistenceUtilitiesTest {

    @Test
    void keysetPageDetectsHasMoreAndSlicesExactly() {
        KeysetPage<Integer> page = KeysetPage.of(List.of(1, 2, 3, 4), 3);
        assertTrue(page.hasMore());
        assertEquals(List.of(1, 2, 3), page.items());

        KeysetPage<Integer> last = KeysetPage.of(List.of(1, 2), 3);
        assertFalse(last.hasMore());
        assertEquals(List.of(1, 2), last.items());

        KeysetPage<Integer> empty = KeysetPage.of(List.of(), 3);
        assertFalse(empty.hasMore());
        assertTrue(empty.items().isEmpty());
    }

    @Test
    void escapeCsvNeutralizesFormulaInjectionAndQuotesSpecialChars() {
        assertEquals("'=SUM(A1:A2)", JdbcStreamExporter.escapeCsv("=SUM(A1:A2)"));
        assertEquals("'+cmd|' /C calc'!A0", JdbcStreamExporter.escapeCsv("+cmd|' /C calc'!A0"));
        assertEquals("'-1+1", JdbcStreamExporter.escapeCsv("-1+1"));
        assertEquals("'@IMPORT(x)", JdbcStreamExporter.escapeCsv("@IMPORT(x)"));
        assertEquals("\"hello, \"\"world\"\"\"", JdbcStreamExporter.escapeCsv("hello, \"world\""));
        assertEquals("", JdbcStreamExporter.escapeCsv(null));
    }

    @Test
    void chunkedPurgeRejectsUnsafeIdentifiersAndClampsBatchSize() {
        assertEquals("outbox_events", ChunkedPurgeSupport.requireIdentifier("outbox_events", "tableName"));
        assertThrows(IllegalArgumentException.class,
                () -> ChunkedPurgeSupport.requireIdentifier("orders; DROP TABLE users;--", "tableName"));
        assertEquals(1, ChunkedPurgeSupport.clampBatch(0));
        assertEquals(5000, ChunkedPurgeSupport.clampBatch(99999));
        assertEquals(250, ChunkedPurgeSupport.clampBatch(250));
    }
}
