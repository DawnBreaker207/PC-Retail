package com.dawn.common.concurrency;

import java.util.List;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class BoundedBatchRunnerTest {

    @Test
    void processesAllItemsAndSeparatesFailures() {
        BoundedBatchRunner.BatchSummary<Integer, Integer> summary = BoundedBatchRunner.run(
                List.of(1, 2, 3, 4, 5),
                2,
                2,
                n -> {
                    if (n == 3) {
                        throw new IllegalStateException("boom");
                    }
                    return n * 10;
                });

        assertEquals(5, summary.totalCount());
        assertTrue(summary.hasFailures());
        assertEquals(4, summary.values().size());
        assertEquals(1, summary.failures().size());
        assertEquals(3, summary.failures().getFirst().item());
    }

    @Test
    void enforcesMaxConcurrencyAcrossBatches() {
        AtomicInteger active = new AtomicInteger();
        AtomicInteger maxObserved = new AtomicInteger();

        BoundedBatchRunner.BatchSummary<Integer, Integer> summary = BoundedBatchRunner.run(
                List.of(1, 2, 3, 4, 5, 6, 7, 8),
                1,
                2,
                n -> {
                    int now = active.incrementAndGet();
                    maxObserved.accumulateAndGet(now, Math::max);
                    try {
                        Thread.sleep(15);
                    } catch (InterruptedException e) {
                        Thread.currentThread().interrupt();
                    } finally {
                        active.decrementAndGet();
                    }
                    return n;
                });

        assertEquals(8, summary.values().size());
        assertFalse(summary.hasFailures());
        assertTrue(maxObserved.get() <= 2, "Expected <= 2 concurrent batches, got " + maxObserved.get());
    }

    @Test
    void handlesEmptyInputAndInvalidBounds() {
        var empty = BoundedBatchRunner.run(List.<Integer>of(), 2, 2, n -> n);
        assertEquals(0, empty.totalCount());
        assertFalse(empty.hasFailures());

        assertThrows(IllegalArgumentException.class,
                () -> BoundedBatchRunner.run(List.of(1), 0, 1, n -> n));
        assertThrows(IllegalArgumentException.class,
                () -> BoundedBatchRunner.run(List.of(1), 1, 0, n -> n));
    }
}
