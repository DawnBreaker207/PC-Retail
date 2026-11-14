package com.dawn.auth.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.TimeUnit;

@Slf4j
@Service
@RequiredArgsConstructor
public class AccountLockoutService {

    private static final String FAILED_ATTEMPTS_PREFIX = "auth:failed_attempts:";
    private static final String LOCKOUT_PREFIX = "auth:account_locked:";
    private static final int MAX_FAILED_ATTEMPTS = 5;
    private static final long LOCKOUT_MINUTES = 15;

    private final StringRedisTemplate redis;

    // In-memory fallback if Redis is unavailable or unconfigured
    private final Map<String, Integer> localFailedAttempts = new ConcurrentHashMap<>();
    private final Map<String, Long> localLockedUntil = new ConcurrentHashMap<>();

    public boolean isLocked(String username) {
        if (username == null || username.isBlank()) return false;
        String key = username.trim().toLowerCase();

        // 1. Check Redis
        try {
            if (redis != null) {
                Boolean locked = redis.hasKey(LOCKOUT_PREFIX + key);
                if (Boolean.TRUE.equals(locked)) {
                    return true;
                }
            }
        } catch (Exception e) {
            log.warn("Redis unreachable while checking lockout for {}: {}", key, e.getMessage());
        }

        // 2. Check in-memory fallback
        Long lockedUntil = localLockedUntil.get(key);
        if (lockedUntil != null) {
            if (System.currentTimeMillis() < lockedUntil) {
                return true;
            } else {
                localLockedUntil.remove(key);
            }
        }
        return false;
    }

    public void recordFailedAttempt(String username) {
        if (username == null || username.isBlank()) return;
        String key = username.trim().toLowerCase();

        try {
            if (redis != null) {
                Long count = redis.opsForValue().increment(FAILED_ATTEMPTS_PREFIX + key);
                long attempts = (count != null) ? count : 1;
                if (attempts == 1) {
                    redis.expire(FAILED_ATTEMPTS_PREFIX + key, LOCKOUT_MINUTES, TimeUnit.MINUTES);
                }
                if (attempts >= MAX_FAILED_ATTEMPTS) {
                    redis.opsForValue().set(LOCKOUT_PREFIX + key, "1", LOCKOUT_MINUTES, TimeUnit.MINUTES);
                    redis.delete(FAILED_ATTEMPTS_PREFIX + key);
                    log.warn("Account {} locked for {} minutes after {} failed attempts", key, LOCKOUT_MINUTES, attempts);
                }
                return;
            }
        } catch (Exception e) {
            log.warn("Redis unreachable while recording failed attempt for {}: {}", key, e.getMessage());
        }

        // In-memory fallback
        int localCount = localFailedAttempts.merge(key, 1, Integer::sum);
        if (localCount >= MAX_FAILED_ATTEMPTS) {
            localLockedUntil.put(key, System.currentTimeMillis() + TimeUnit.MINUTES.toMillis(LOCKOUT_MINUTES));
            localFailedAttempts.remove(key);
            log.warn("Account {} locally locked for {} minutes after {} failed attempts", key, LOCKOUT_MINUTES, localCount);
        }
    }

    public void resetFailedAttempts(String username) {
        if (username == null || username.isBlank()) return;
        String key = username.trim().toLowerCase();

        try {
            if (redis != null) {
                redis.delete(FAILED_ATTEMPTS_PREFIX + key);
                redis.delete(LOCKOUT_PREFIX + key);
            }
        } catch (Exception e) {
            log.warn("Redis unreachable while resetting lockout for {}: {}", key, e.getMessage());
        }
        localFailedAttempts.remove(key);
        localLockedUntil.remove(key);
    }
}
