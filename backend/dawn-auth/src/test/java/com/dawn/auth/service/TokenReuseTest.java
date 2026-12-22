package com.dawn.auth.service;

import com.dawn.auth.dto.TokenResponse;
import com.dawn.auth.entity.RefreshToken;
import com.dawn.auth.entity.UserCredential;
import com.dawn.auth.repository.RefreshTokenRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.test.util.ReflectionTestUtils;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;
import java.util.Optional;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class TokenReuseTest {

    private RefreshTokenRepository refreshTokenRepository;
    private JwtIssuerService jwtIssuerService;
    private StringRedisTemplate redis;
    private ValueOperations<String, String> valueOps;
    private TokenService tokenService;

    @SuppressWarnings("unchecked")
    @BeforeEach
    void setUp() {
        refreshTokenRepository = mock(RefreshTokenRepository.class);
        jwtIssuerService = mock(JwtIssuerService.class);
        redis = mock(StringRedisTemplate.class);
        valueOps = mock(ValueOperations.class);
        when(redis.opsForValue()).thenReturn(valueOps);
        when(jwtIssuerService.issue(anyLong(), anyString(), anyList())).thenReturn("new-access-token");
        when(jwtIssuerService.expirationMs()).thenReturn(900_000L);

        tokenService = new TokenService(refreshTokenRepository, jwtIssuerService, redis);
        ReflectionTestUtils.setField(tokenService, "refreshExpirationMs", 86_400_000L);
    }

    @Test
    void rotatesValidRefreshTokenAndMarksOldOneRevoked() {
        String raw = "valid-refresh-token";
        RefreshToken stored = RefreshToken.builder()
                .userId(42L)
                .tokenHash(sha256(raw))
                .revoked(false)
                .expiresAt(Instant.now().plusSeconds(3600))
                .build();
        UserCredential cred = UserCredential.builder()
                .userId(42L)
                .email("user@example.com")
                .roles(new String[]{"ROLE_USER"})
                .build();

        when(refreshTokenRepository.findByTokenHash(sha256(raw))).thenReturn(Optional.of(stored));

        TokenResponse resp = tokenService.rotate(raw, cred);

        assertEquals("new-access-token", resp.accessToken());
        assertNotNull(resp.refreshToken());
        assertTrue(stored.isRevoked());
        verify(refreshTokenRepository, never()).revokeAllByUserId(anyLong());
        verify(refreshTokenRepository, times(2)).save(any(RefreshToken.class));
    }

    @Test
    void revokesAllSessionsWhenRevokedRefreshTokenIsReused() {
        String raw = "reused-refresh-token";
        RefreshToken stored = RefreshToken.builder()
                .userId(42L)
                .tokenHash(sha256(raw))
                .revoked(true)
                .expiresAt(Instant.now().plusSeconds(3600))
                .build();
        UserCredential cred = UserCredential.builder()
                .userId(42L)
                .email("user@example.com")
                .roles(new String[]{"ROLE_USER"})
                .build();

        when(refreshTokenRepository.findByTokenHash(sha256(raw))).thenReturn(Optional.of(stored));

        IllegalArgumentException ex = assertThrows(
                IllegalArgumentException.class,
                () -> tokenService.rotate(raw, cred)
        );
        assertTrue(ex.getMessage().toLowerCase().contains("reuse"));
        verify(refreshTokenRepository).revokeAllByUserId(42L);
        verify(valueOps).set(eq("user:revoked_at:42"), anyString(), eq(24L), eq(TimeUnit.HOURS));
    }

    @Test
    void rejectsExpiredTokenWithoutRevokingOtherSessions() {
        String raw = "expired-refresh-token";
        RefreshToken stored = RefreshToken.builder()
                .userId(42L)
                .tokenHash(sha256(raw))
                .revoked(false)
                .expiresAt(Instant.now().minusSeconds(60))
                .build();
        UserCredential cred = UserCredential.builder()
                .userId(42L)
                .email("user@example.com")
                .roles(new String[]{"ROLE_USER"})
                .build();

        when(refreshTokenRepository.findByTokenHash(sha256(raw))).thenReturn(Optional.of(stored));

        assertThrows(IllegalArgumentException.class, () -> tokenService.rotate(raw, cred));
        verify(refreshTokenRepository, never()).revokeAllByUserId(anyLong());
    }

    private static String sha256(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return Base64.getEncoder().encodeToString(digest.digest(input.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }
}
