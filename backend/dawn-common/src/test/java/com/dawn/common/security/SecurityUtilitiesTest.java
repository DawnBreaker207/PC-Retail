package com.dawn.common.security;

import io.jsonwebtoken.Jwts;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class SecurityUtilitiesTest {

    @Test
    void auditLedgerVerifiesAuthenticChain() {
        CryptographicAuditLedger ledger = new CryptographicAuditLedger();
        List<CryptographicAuditLedger.ChainedLedgerEntry> chain = new ArrayList<>();
        Instant now = Instant.parse("2026-01-01T00:00:00Z");

        chain.add(ledger.appendEntry(chain, 101L, "REFUND_APPROVED", "{\"amount\":50000}", now));
        chain.add(ledger.appendEntry(chain, 101L, "REFUND_PAID", "{\"ref\":\"TX1\"}", now.plusSeconds(10)));

        CryptographicAuditLedger.TamperReport report = ledger.verifyIntegrity(chain);
        assertThat(report.isValid()).isTrue();
        assertThat(report.lastValidSequence()).isEqualTo(2L);
    }

    @Test
    void auditLedgerDetectsTamperedPayload() {
        CryptographicAuditLedger ledger = new CryptographicAuditLedger();
        List<CryptographicAuditLedger.ChainedLedgerEntry> chain = new ArrayList<>();
        Instant now = Instant.parse("2026-01-01T00:00:00Z");

        chain.add(ledger.appendEntry(chain, 101L, "PRICE_UPDATE", "{\"price\":1000}", now));
        CryptographicAuditLedger.ChainedLedgerEntry second =
                ledger.appendEntry(chain, 101L, "PRICE_UPDATE", "{\"price\":2000}", now.plusSeconds(5));
        chain.add(new CryptographicAuditLedger.ChainedLedgerEntry(
                second.sequenceNo(),
                second.entityId(),
                second.eventType(),
                "{\"price\":1}",
                second.timestamp(),
                second.previousHash(),
                second.currentHash()));

        CryptographicAuditLedger.TamperReport report = ledger.verifyIntegrity(chain);
        assertThat(report.isValid()).isFalse();
        assertThat(report.lastValidSequence()).isEqualTo(1L);
    }

    @Test
    void audienceValidatorIsNonBreakingWhenUnset() {
        JwtAudienceValidator validator = new JwtAudienceValidator("");
        assertThat(validator.isEnforced()).isFalse();
        assertThat(validator.isValid(Jwts.claims().build())).isTrue();
    }

    @Test
    void audienceValidatorEnforcesExpectedAudience() {
        JwtAudienceValidator validator = new JwtAudienceValidator("pc-retail-api");
        assertThat(validator.isEnforced()).isTrue();
        assertThat(validator.isValid(Jwts.claims().audience().add("pc-retail-api").and().build())).isTrue();
        assertThat(validator.isValid(Jwts.claims().audience().add("other-service").and().build())).isFalse();
        assertThat(validator.isValid(Jwts.claims().build())).isFalse();
    }
}
