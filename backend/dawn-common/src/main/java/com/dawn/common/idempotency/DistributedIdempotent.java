package com.dawn.common.idempotency;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Ensures distributed idempotency via Redis SETNX locks.
 * Evaluates dynamic SpEL expressions against method parameters to reject duplicate/concurrent replays.
 */
@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.METHOD)
public @interface DistributedIdempotent {
    /** SpEL expression resolving the unique idempotency key, e.g. "#idempotencyKey" or "#req.idempotencyKey". */
    String key();

    /** Prefix namespace for Redis keys. */
    String prefix() default "idempotency:";

    /** TTL in seconds for the idempotency lock. */
    long ttlSeconds() default 120;
}
