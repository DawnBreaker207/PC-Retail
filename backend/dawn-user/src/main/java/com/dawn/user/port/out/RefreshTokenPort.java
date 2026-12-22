package com.dawn.user.port.out;

import com.dawn.user.entity.RefreshToken;
import java.time.Instant;
import java.util.Optional;

public interface RefreshTokenPort {
    Optional<RefreshToken> findByTokenHash(String tokenHash);
    RefreshToken save(RefreshToken token);
    void revokeAllForUser(Long userId, Instant now);
}
