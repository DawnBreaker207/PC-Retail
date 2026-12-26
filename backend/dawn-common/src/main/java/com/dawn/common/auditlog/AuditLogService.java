package com.dawn.common.auditlog;

import com.dawn.common.lock.PostgresAdvisoryLockService;
import com.dawn.common.persistence.ChunkedPurgeSupport;
import com.dawn.common.response.ResponsePage;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.transaction.annotation.Propagation;
import tools.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Lazy;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.scheduling.annotation.Async;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.time.ZoneOffset;

@Service
@RequiredArgsConstructor
@Slf4j
public class AuditLogService {
    private static final long AUDIT_CLEANUP_LOCK_KEY = 7_402_002L;
    private static final int AUDIT_RETENTION_DAYS = 180;
    private static final int AUDIT_CLEANUP_BATCH_SIZE = 1000;
    private static final int AUDIT_CLEANUP_MAX_BATCHES = 50;

    private final AuditLogRepository auditLogRepository;
    private final ObjectMapper objectMapper;
    private ChunkedPurgeSupport chunkedPurgeSupport;
    private PostgresAdvisoryLockService advisoryLockService;

    @Autowired
    @Lazy
    private AuditLogService self;

    @Autowired(required = false)
    public void setPersistenceUtilities(
            ChunkedPurgeSupport chunkedPurgeSupport,
            PostgresAdvisoryLockService advisoryLockService) {
        this.chunkedPurgeSupport = chunkedPurgeSupport;
        this.advisoryLockService = advisoryLockService;
    }

    @Transactional(readOnly = true)
    public ResponsePage<AuditLog> searchLogs(
            LocalDateTime startDate,
            LocalDateTime endDate,
            int page,
            int size) {
        Page<AuditLog> result = auditLogRepository.findAll(AuditLogSpecification.build(startDate, endDate),
                PageRequest.of(page, size, Sort.by("createdAt").descending())
        );
        return ResponsePage.of(
                result.getContent(),
                page,
                size,
                result.getTotalElements());
    }

    @Transactional
    @Scheduled(cron = "0 0 3 * * ?")
    public void autoCleanLogs() {
        if (chunkedPurgeSupport != null && advisoryLockService != null) {
            boolean acquired = advisoryLockService.executeWithTryLock(AUDIT_CLEANUP_LOCK_KEY, () -> {
                int totalDeleted = 0;
                for (int i = 0; i < AUDIT_CLEANUP_MAX_BATCHES; i++) {
                    int deleted = chunkedPurgeSupport.purgeOlderThanDays(
                            "audit_logs", "id", "created_at",
                            AUDIT_RETENTION_DAYS, AUDIT_CLEANUP_BATCH_SIZE);
                    totalDeleted += deleted;
                    if (deleted < AUDIT_CLEANUP_BATCH_SIZE) {
                        break;
                    }
                }
                if (totalDeleted > 0) {
                    log.info("AuditLogService chunk-cleaned {} rows older than {} days",
                            totalDeleted, AUDIT_RETENTION_DAYS);
                }
            });
            if (!acquired) {
                log.debug("Audit log cleanup skipped: advisory lock {} held by another instance",
                        AUDIT_CLEANUP_LOCK_KEY);
            }
            return;
        }
        LocalDateTime threshold = LocalDateTime.now().minusMonths(6);
        log.info("Starting clean audit log before: {}", threshold);

        auditLogRepository.deleteOlderThan(threshold.toInstant(ZoneOffset.UTC));
        log.info("Auto start clean Audit Log before: {}", threshold);
    }

    /** Dispatcher: Tier 1 đồng bộ + tx riêng; Tier 2 bất đồng bộ best-effort. */
    public void log(String action, String entityType, Long entityId, String oldValue, String newValue, Long actorId, String actorRole, int tier) {
        if (tier == 1) {
            // Tier 1 (refund/dispute): synchronous, separate transaction — survives main tx rollback
            self.writeTier1Log(action, entityType, entityId, oldValue, newValue, actorId, actorRole);
        } else {
            // via proxy so @Async takes effect; direct self-call bypasses the proxy
            self.writeTier2Log(action, entityType, entityId, oldValue, newValue, actorId, actorRole);
        }
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void writeTier1Log(String action, String entityType, Long entityId, String oldValue, String newValue, Long actorId, String actorRole) {
        persist(action, entityType, entityId, oldValue, newValue, actorId, actorRole, 1, "SUCCESS", null);
    }

    @Async
    public void writeTier2Log(String action, String entityType, Long entityId, String oldValue, String newValue, Long actorId, String actorRole) {
        persist(action, entityType, entityId, oldValue, newValue, actorId, actorRole, 2, "SUCCESS", null);
    }

    private void persist(String action, String entityType, Long entityId, String oldValue, String newValue,
                         Long actorId, String actorRole, int tier, String status, String errorMessage) {
        try {
            AuditLog auditLog = AuditLog.builder()
                    .action(action)
                    .entityType(entityType)
                    .entityId(entityId)
                    .oldValue(toJson(oldValue))
                    .newValue(toJson(newValue))
                    .actorId(actorId)
                    .actorRole(actorRole)
                    .tier((short) tier)
                    .status(status)
                    .errorMessage(errorMessage)
                    .build();
            auditLogRepository.save(auditLog);
        } catch (Exception e) {
            log.warn("Audit log save failed (non-critical)", e);
        }
    }

    /** jsonb chỉ nhận JSON hợp lệ — bọc String thường thành chuỗi JSON. */
    private String toJson(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        if (trimmed.startsWith("{") || trimmed.startsWith("[")) return value;
        try {
            return objectMapper.writeValueAsString(value);
        } catch (Exception e) {
            return "\"\"";
        }
    }
}
