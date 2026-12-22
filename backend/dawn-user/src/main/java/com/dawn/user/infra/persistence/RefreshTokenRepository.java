package com.dawn.user.infra.persistence;

import com.dawn.user.entity.RefreshToken;
import com.dawn.user.port.out.RefreshTokenPort;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.time.Instant;
import java.util.Optional;

@Repository
public interface RefreshTokenRepository extends JpaRepository<RefreshToken, Long>, RefreshTokenPort {

    @Override
    Optional<RefreshToken> findByTokenHash(String tokenHash);

    @Override
    @Modifying
    @Query("UPDATE RefreshToken r SET r.revokedAt = :now WHERE r.userId = :userId AND r.revokedAt IS NULL")
    void revokeAllForUser(Long userId, Instant now);
}
