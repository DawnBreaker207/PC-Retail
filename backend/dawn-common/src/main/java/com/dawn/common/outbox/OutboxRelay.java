package com.dawn.common.outbox;

import com.dawn.common.lock.PostgresAdvisoryLockService;
import com.dawn.common.persistence.ChunkedPurgeSupport;
import lombok.extern.slf4j.Slf4j;
import jakarta.annotation.PreDestroy;
import org.apache.kafka.clients.producer.KafkaProducer;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.clients.producer.RecordMetadata;
import org.apache.kafka.common.serialization.StringSerializer;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Properties;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;

/**
 * Đọc outbox chưa publish và đẩy Kafka. At-least-once: gửi xong mới set publishedAt.
 * Sử dụng SELECT ... FOR UPDATE SKIP LOCKED để nhiều instance scale ngang không bao giờ bị đụng độ.
 */
@Component
@Slf4j
@ConditionalOnProperty(name = "app.outbox.relay.enabled", havingValue = "true", matchIfMissing = true)
public class OutboxRelay {

    private static final long OUTBOX_CLEANUP_LOCK_KEY = 7_402_001L;
    private static final int OUTBOX_RETENTION_DAYS = 7;
    private static final int OUTBOX_CLEANUP_BATCH_SIZE = 1000;
    private static final int OUTBOX_CLEANUP_MAX_BATCHES = 50;

    private final OutboxRepository outboxRepository;
    private final String bootstrapServers;
    private ChunkedPurgeSupport chunkedPurgeSupport;
    private PostgresAdvisoryLockService advisoryLockService;
    private KafkaProducer<String, String> producer;

    public OutboxRelay(
            OutboxRepository outboxRepository,
            @Value("${spring.kafka.bootstrap-servers:${KAFKA_BOOTSTRAP_SERVERS:localhost:29092}}")
            String bootstrapServers) {
        this.outboxRepository = outboxRepository;
        this.bootstrapServers = bootstrapServers;
    }

    @Autowired(required = false)
    public void setPersistenceUtilities(
            ChunkedPurgeSupport chunkedPurgeSupport,
            PostgresAdvisoryLockService advisoryLockService) {
        this.chunkedPurgeSupport = chunkedPurgeSupport;
        this.advisoryLockService = advisoryLockService;
    }

    @Transactional
    @Scheduled(fixedDelayString = "${app.outbox.relay.fixed-delay-ms:1000}")
    public void relay() {
        List<OutboxEvent> pending = outboxRepository.findPendingEventsWithLock(100);
        if (pending.isEmpty()) {
            return;
        }
        List<Future<RecordMetadata>> futures = new ArrayList<>(pending.size());
        for (OutboxEvent event : pending) {
            futures.add(sendRecord(new ProducerRecord<>(
                    event.getTopic(),
                    event.getAggregateType() + ":" + event.getAggregateId(),
                    event.getPayload())));
        }

        List<OutboxEvent> updated = new ArrayList<>(pending.size());
        Instant now = Instant.now();
        for (int i = 0; i < pending.size(); i++) {
            OutboxEvent event = pending.get(i);
            try {
                futures.get(i).get(5, TimeUnit.SECONDS);
                event.setPublishedAt(now);
                event.setAttempts(event.getAttempts() + 1);
                updated.add(event);
            } catch (Exception e) {
                event.setAttempts(event.getAttempts() + 1);
                updated.add(event);
                log.warn("Outbox relay paused at id={}: {}", event.getId(), e.getMessage());
                break;
            }
        }
        if (!updated.isEmpty()) {
            outboxRepository.saveAll(updated);
        }
    }

    protected Future<RecordMetadata> sendRecord(ProducerRecord<String, String> record) {
        return producer().send(record);
    }

    @Transactional
    @Scheduled(cron = "${app.outbox.relay.cleanup-cron:0 0 3 * * ?}")
    public void cleanupOldPublishedEvents() {
        if (chunkedPurgeSupport != null && advisoryLockService != null) {
            boolean acquired = advisoryLockService.executeWithTryLock(OUTBOX_CLEANUP_LOCK_KEY, () -> {
                int totalDeleted = 0;
                for (int i = 0; i < OUTBOX_CLEANUP_MAX_BATCHES; i++) {
                    int deleted = chunkedPurgeSupport.purgeOlderThanDays(
                            "outbox_events", "id", "published_at",
                            OUTBOX_RETENTION_DAYS, OUTBOX_CLEANUP_BATCH_SIZE);
                    totalDeleted += deleted;
                    if (deleted < OUTBOX_CLEANUP_BATCH_SIZE) {
                        break;
                    }
                }
                if (totalDeleted > 0) {
                    log.info("Outbox relay chunk-cleaned {} published events older than {} days",
                            totalDeleted, OUTBOX_RETENTION_DAYS);
                }
            });
            if (!acquired) {
                log.debug("Outbox cleanup skipped: advisory lock {} held by another instance", OUTBOX_CLEANUP_LOCK_KEY);
            }
            return;
        }
        Instant threshold = Instant.now().minus(Duration.ofDays(OUTBOX_RETENTION_DAYS));
        int deleted = outboxRepository.deleteOldPublishedEvents(threshold);
        if (deleted > 0) {
            log.info("Outbox relay cleaned up {} old published events older than {} days",
                    deleted, OUTBOX_RETENTION_DAYS);
        }
    }

    private KafkaProducer<String, String> producer() {
        if (producer == null) {
            Properties props = new Properties();
            props.put(ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrapServers);
            props.put(ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class.getName());
            props.put(ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, StringSerializer.class.getName());
            props.put(ProducerConfig.ACKS_CONFIG, "all");
            props.put(ProducerConfig.ENABLE_IDEMPOTENCE_CONFIG, "true");
            props.put(ProducerConfig.MAX_BLOCK_MS_CONFIG, "2000");
            props.put(ProducerConfig.CLIENT_ID_CONFIG, "dawn-outbox-relay");
            producer = new KafkaProducer<>(props);
        }
        return producer;
    }

    @PreDestroy
    public void close() {
        if (producer != null) {
            producer.flush();
            producer.close(Duration.ofSeconds(2));
            producer = null;
        }
    }
}
