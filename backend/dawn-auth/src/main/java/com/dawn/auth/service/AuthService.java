package com.dawn.auth.service;

import com.dawn.auth.dto.LoginRequest;
import com.dawn.auth.dto.RegisterRequest;
import com.dawn.auth.dto.TokenResponse;
import com.dawn.auth.entity.UserCredential;
import com.dawn.auth.repository.UserCredentialRepository;
import com.dawn.common.exception.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;

@Service
@RequiredArgsConstructor
public class AuthService {

    // Dummy BCrypt hash (cost 10) used when email does not exist to equalize login response time
    // and prevent timing side-channel account enumeration.
    private static final String DUMMY_BCRYPT_HASH =
            "$2a$10$abcdefghijklmnopqrstuu000000000000000000000000000000";

    private final UserCredentialRepository userCredentialRepository;
    private final PasswordEncoder passwordEncoder;
    private final TokenService tokenService;
    private final JdbcTemplate jdbcTemplate;
    private final AccountLockoutService accountLockoutService;

    @Transactional
    public TokenResponse register(RegisterRequest req) {
        if (userCredentialRepository.existsByEmail(req.email())) {
            throw new IllegalArgumentException("Email already registered");
        }
        Long userId = Optional.ofNullable(req.userId())
                .orElseGet(() -> userCredentialRepository.findMaxUserId() + 1);

        String displayName = (req.fullName() != null && !req.fullName().isBlank())
                ? req.fullName()
                : req.email().split("@")[0];

        jdbcTemplate.update("""
                INSERT INTO users (id, email, password_hash, full_name, phone, system_role, status, addresses)
                VALUES (?, ?, ?, ?, ?, 'CUSTOMER', 'ACTIVE', '[]')
                ON CONFLICT (id) DO NOTHING
                """, userId, req.email().toLowerCase(), "auth-managed", displayName, req.phone());

        UserCredential cred = UserCredential.builder()
                .userId(userId)
                .email(req.email())
                .passwordHash(passwordEncoder.encode(req.password()))
                .roles(new String[]{"ROLE_USER", "ROLE_CUSTOMER"})
                .build();
        userCredentialRepository.save(cred);

        return tokenService.issue(cred);
    }

    @Transactional
    public TokenResponse login(LoginRequest req) {
        String identifier = req.email().trim().toLowerCase();
        if (accountLockoutService.isLocked(identifier)) {
            throw new ApiException(HttpStatus.LOCKED, "Account is temporarily locked due to 5 consecutive failed login attempts. Please try again after 15 minutes.");
        }

        Optional<UserCredential> credOpt = userCredentialRepository.findByEmail(req.email());
        if (credOpt.isEmpty()) {
            passwordEncoder.matches(req.password(), DUMMY_BCRYPT_HASH);
            accountLockoutService.recordFailedAttempt(identifier);
            if (accountLockoutService.isLocked(identifier)) {
                throw new ApiException(HttpStatus.LOCKED, "Account is temporarily locked due to 5 consecutive failed login attempts. Please try again after 15 minutes.");
            }
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }

        UserCredential cred = credOpt.get();
        if (cred.isLocked()) {
            throw new ApiException(HttpStatus.LOCKED, "Account is locked");
        }
        if (!cred.isEnabled()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Account is disabled");
        }

        if (!passwordEncoder.matches(req.password(), cred.getPasswordHash())) {
            accountLockoutService.recordFailedAttempt(identifier);
            if (accountLockoutService.isLocked(identifier)) {
                throw new ApiException(HttpStatus.LOCKED, "Account is temporarily locked due to 5 consecutive failed login attempts. Please try again after 15 minutes.");
            }
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid credentials");
        }

        accountLockoutService.resetFailedAttempts(identifier);
        return tokenService.issue(cred);
    }

    @Transactional
    public TokenResponse refresh(String rawRefreshToken) {
        // We need to find the user by refresh token hash before rotating
        String hash = hashToken(rawRefreshToken);
        var stored = tokenService.findAnyByHash(hash)
                .orElseThrow(() -> new IllegalArgumentException("Invalid refresh token"));

        UserCredential cred = userCredentialRepository.findByUserId(stored.getUserId())
                .orElseThrow(() -> new IllegalStateException("User not found"));

        return tokenService.rotate(rawRefreshToken, cred);
    }

    @Transactional
    public void logout(Long userId, String accessToken, long accessTokenExpiresIn) {
        tokenService.revokeAll(userId);
        if (accessToken != null && !accessToken.isBlank()) {
            tokenService.blacklistAccessToken(accessToken, accessTokenExpiresIn);
        }
    }

    private String hashToken(String raw) {
        try {
            var digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(raw.getBytes(StandardCharsets.UTF_8));
            return Base64.getEncoder().encodeToString(hash);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }
}
