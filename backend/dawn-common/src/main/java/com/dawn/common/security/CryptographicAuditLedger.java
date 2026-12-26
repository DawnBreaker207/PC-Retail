package com.dawn.common.security;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Objects;

/**
 * Cryptographic hash-chained audit ledger.
 * Computes chained SHA-256 hashes linking every sensitive domain event (refunds, role changes,
 * price/stock overrides) to its predecessor so tampering is immediately detectable.
 */
public class CryptographicAuditLedger {

    public static final String GENESIS_HASH = "0000000000000000000000000000000000000000000000000000000000000000";

    public record ChainedLedgerEntry(
            long sequenceNo,
            long entityId,
            String eventType,
            String payloadJson,
            Instant timestamp,
            String previousHash,
            String currentHash
    ) {}

    public record TamperReport(
            boolean isValid,
            long lastValidSequence,
            String details
    ) {}

    public String calculateHash(
            String previousHash,
            long sequenceNo,
            long entityId,
            String eventType,
            String payloadJson,
            Instant timestamp
    ) {
        String dataToHash = previousHash + "|"
                + sequenceNo + "|"
                + entityId + "|"
                + eventType + "|"
                + payloadJson + "|"
                + timestamp.toEpochMilli();

        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hashBytes = digest.digest(dataToHash.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hashBytes);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", e);
        }
    }

    public ChainedLedgerEntry appendEntry(
            List<ChainedLedgerEntry> existingChain,
            long entityId,
            String eventType,
            String payloadJson,
            Instant timestamp
    ) {
        String prevHash = existingChain.isEmpty()
                ? GENESIS_HASH
                : existingChain.getLast().currentHash();

        long nextSeq = existingChain.isEmpty()
                ? 1L
                : existingChain.getLast().sequenceNo() + 1;

        String hash = calculateHash(prevHash, nextSeq, entityId, eventType, payloadJson, timestamp);

        return new ChainedLedgerEntry(
                nextSeq,
                entityId,
                eventType,
                payloadJson,
                timestamp,
                prevHash,
                hash
        );
    }

    public TamperReport verifyIntegrity(List<ChainedLedgerEntry> chain) {
        if (chain == null || chain.isEmpty()) {
            return new TamperReport(true, 0L, "Ledger is empty");
        }

        String expectedPrev = GENESIS_HASH;

        for (int i = 0; i < chain.size(); i++) {
            ChainedLedgerEntry entry = chain.get(i);

            if (!Objects.equals(entry.previousHash(), expectedPrev)) {
                return new TamperReport(
                        false,
                        i > 0 ? chain.get(i - 1).sequenceNo() : 0L,
                        "Broken previous hash at sequence %d. Expected: %s, Found: %s".formatted(
                                entry.sequenceNo(), expectedPrev, entry.previousHash())
                );
            }

            String recomputedHash = calculateHash(
                    entry.previousHash(),
                    entry.sequenceNo(),
                    entry.entityId(),
                    entry.eventType(),
                    entry.payloadJson(),
                    entry.timestamp()
            );

            if (!Objects.equals(entry.currentHash(), recomputedHash)) {
                return new TamperReport(
                        false,
                        i > 0 ? chain.get(i - 1).sequenceNo() : 0L,
                        "Tampered payload detected at sequence %d. Stored hash does not match content.".formatted(
                                entry.sequenceNo())
                );
            }

            expectedPrev = entry.currentHash();
        }

        return new TamperReport(true, chain.getLast().sequenceNo(), "Chain verified authentic");
    }
}
