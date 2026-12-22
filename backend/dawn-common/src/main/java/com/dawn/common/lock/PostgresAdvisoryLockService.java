package com.dawn.common.lock;

import java.util.Optional;
import java.util.function.Supplier;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

/**
 * Database-level distributed locking using PostgreSQL Transaction Advisory Locks.
 * <p>
 * Unlike Redis locks, {@code pg_try_advisory_xact_lock} is bound to the DB transaction lifecycle,
 * guaranteeing automatic release upon commit or rollback — immune to app-to-cache network partitions.
 */
public class PostgresAdvisoryLockService {

    private final JdbcClient jdbc;

    public PostgresAdvisoryLockService(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public <T> Optional<T> executeWithTryLock(long lockKey, Supplier<T> action) {
        Boolean acquired = jdbc.sql("SELECT pg_try_advisory_xact_lock(:key)")
                .param("key", lockKey)
                .query(Boolean.class)
                .single();

        if (Boolean.TRUE.equals(acquired)) {
            return Optional.ofNullable(action.get());
        }
        return Optional.empty();
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public boolean executeWithTryLock(long lockKey, Runnable action) {
        Boolean acquired = jdbc.sql("SELECT pg_try_advisory_xact_lock(:key)")
                .param("key", lockKey)
                .query(Boolean.class)
                .single();

        if (Boolean.TRUE.equals(acquired)) {
            action.run();
            return true;
        }
        return false;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public <T> T executeWithLock(long lockKey, Supplier<T> action) {
        jdbc.sql("SELECT pg_advisory_xact_lock(:key)")
                .param("key", lockKey)
                .query()
                .singleRow();

        return action.get();
    }
}
