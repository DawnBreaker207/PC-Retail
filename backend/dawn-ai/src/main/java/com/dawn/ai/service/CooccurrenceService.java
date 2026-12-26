package com.dawn.ai.service;

import com.dawn.common.event.ClickstreamEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ZSetOperations;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Item-based collaborative filtering via co-occurrence matrix.
 * When user views SKU A then B in the same session, increments co(A,B) and co(B,A).
 * Stored in Redis ZSets: rec:item:{skuId} -> sorted set of (relatedSkuId, score).
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class CooccurrenceService {

    private static final String KEY_PREFIX = "rec:item:";
    private static final Duration TTL = Duration.ofHours(25);
    private static final Duration SESSION_IDLE_TTL = Duration.ofHours(1);
    private static final int MAX_SESSIONS = 50_000;
    private static final int MAX_VIEWS_PER_SESSION = 20;

    private record SessionViews(CopyOnWriteArrayList<Long> skuIds, Instant lastSeen) {}

    private final Map<Long, SessionViews> sessionBuffer = new ConcurrentHashMap<>();

    private final StringRedisTemplate redisTemplate;

    public void recordView(ClickstreamEvent event) {
        if (event.skuId() == null || event.userId() == null) {
            return;
        }
        if (sessionBuffer.size() >= MAX_SESSIONS && !sessionBuffer.containsKey(event.userId())) {
            evictStaleSessionBuffers();
            if (sessionBuffer.size() >= MAX_SESSIONS) {
                return;
            }
        }
        Instant now = Instant.now();
        SessionViews session = sessionBuffer.compute(event.userId(), (uid, existing) -> {
            if (existing == null || existing.lastSeen().isBefore(now.minus(SESSION_IDLE_TTL))) {
                return new SessionViews(new CopyOnWriteArrayList<>(), now);
            }
            return new SessionViews(existing.skuIds(), now);
        });

        CopyOnWriteArrayList<Long> views = session.skuIds();
        if (!views.contains(event.skuId())) {
            for (Long prevSkuId : views) {
                String keyA = KEY_PREFIX + prevSkuId;
                String keyB = KEY_PREFIX + event.skuId();
                redisTemplate.opsForZSet().incrementScore(keyA, event.skuId().toString(), 1.0);
                redisTemplate.opsForZSet().incrementScore(keyB, prevSkuId.toString(), 1.0);
                redisTemplate.expire(keyA, TTL);
                redisTemplate.expire(keyB, TTL);
            }
            if (views.size() >= MAX_VIEWS_PER_SESSION) {
                views.removeFirst();
            }
            views.add(event.skuId());
        }
    }

    public List<Long> getRecommendations(Long skuId, int limit) {
        Set<ZSetOperations.TypedTuple<String>> tuples = redisTemplate.opsForZSet()
                .reverseRangeWithScores(KEY_PREFIX + skuId, 0, limit - 1);
        if (tuples == null) {
            return List.of();
        }
        return tuples.stream()
                .map(t -> Long.parseLong(Objects.requireNonNull(t.getValue())))
                .toList();
    }

    @Scheduled(fixedDelay = 3_600_000)
    public void evictStaleSessionBuffers() {
        Instant cutoff = Instant.now().minus(SESSION_IDLE_TTL);
        int before = sessionBuffer.size();
        sessionBuffer.entrySet().removeIf(e -> e.getValue().lastSeen().isBefore(cutoff));
        int evicted = before - sessionBuffer.size();
        if (evicted > 0) {
            log.info("Evicted {} stale co-occurrence session buffers ({} active)", evicted, sessionBuffer.size());
        }
    }
}
