package com.dawn.auth.service;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class AccountLockoutServiceTest {

    private AccountLockoutService service;

    @BeforeEach
    void setUp() {
        // null redis falls back cleanly to concurrent in-memory maps
        service = new AccountLockoutService(null);
    }

    @Test
    void locksAccountAfter5ConsecutiveFailedAttempts() {
        String username = "attacker_target@example.com";

        assertFalse(service.isLocked(username));

        for (int i = 1; i <= 4; i++) {
            service.recordFailedAttempt(username);
            assertFalse(service.isLocked(username), "Should not lock on attempt " + i);
        }

        service.recordFailedAttempt(username);
        assertTrue(service.isLocked(username), "Should lock on 5th consecutive failure");
    }

    @Test
    void resetsFailedAttemptsOnSuccess() {
        String username = "user@example.com";

        for (int i = 0; i < 3; i++) {
            service.recordFailedAttempt(username);
        }
        assertFalse(service.isLocked(username));

        service.resetFailedAttempts(username);

        // Recording 4 more attempts should not lock since counter was reset
        for (int i = 0; i < 4; i++) {
            service.recordFailedAttempt(username);
        }
        assertFalse(service.isLocked(username));
    }
}
