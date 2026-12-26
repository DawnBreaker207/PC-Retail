package com.dawn.common.security;

import io.jsonwebtoken.Claims;
import java.util.Set;

/**
 * Validates that a parsed JWT {@code aud} claim contains the expected audience.
 * Designed to be non-breaking: when {@code expectedAudience} is blank/null, validation passes.
 */
public class JwtAudienceValidator {

    private final String expectedAudience;

    public JwtAudienceValidator(String expectedAudience) {
        this.expectedAudience = expectedAudience == null ? "" : expectedAudience.trim();
    }

    public boolean isEnforced() {
        return !expectedAudience.isEmpty();
    }

    public boolean isValid(Claims claims) {
        if (!isEnforced()) {
            return true;
        }
        if (claims == null) {
            return false;
        }
        Set<String> audiences = claims.getAudience();
        return audiences != null && audiences.contains(expectedAudience);
    }
}
