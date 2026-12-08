package com.kutub.payledger.auth.service;

import com.kutub.payledger.auth.entity.RefreshToken;
import com.kutub.payledger.auth.repository.RefreshTokenRepository;
import com.kutub.payledger.common.exception.BusinessException;
import com.kutub.payledger.common.util.TokenHashUtil;
import com.kutub.payledger.user.entity.AppUser;
import com.kutub.payledger.user.enums.UserStatus;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.Base64;

/**
 * Manages opaque refresh tokens with SHA-256 hashing, single-use rotation, and reuse detection.
 */
@Service
@RequiredArgsConstructor
public class RefreshTokenService {

    private static final SecureRandom RANDOM = new SecureRandom();

    private final RefreshTokenRepository refreshTokenRepository;

    @Value("${app.jwt.refresh-expiration-days:7}")
    private long refreshExpirationDays = 7L;

    public record RotatedTokenPair(AppUser user, String rawRefreshToken) {
    }

    @Transactional
    public String issueRefreshToken(AppUser user) {
        byte[] randomBytes = new byte[48];
        RANDOM.nextBytes(randomBytes);
        String rawRefreshToken = Base64.getUrlEncoder().withoutPadding().encodeToString(randomBytes);

        RefreshToken entity = RefreshToken.builder()
                .user(user)
                .tokenHash(TokenHashUtil.sha256Hex(rawRefreshToken))
                .expiresAt(LocalDateTime.now().plusDays(refreshExpirationDays))
                .build();
        refreshTokenRepository.save(entity);
        return rawRefreshToken;
    }

    @Transactional(noRollbackFor = BusinessException.class)
    public RotatedTokenPair validateAndRotateRefreshToken(String rawRefreshToken) {
        RefreshToken stored = refreshTokenRepository.findByTokenHash(TokenHashUtil.sha256Hex(rawRefreshToken))
                .orElseThrow(() -> new BusinessException("Invalid refresh token", HttpStatus.UNAUTHORIZED));

        LocalDateTime now = LocalDateTime.now();
        AppUser user = stored.getUser();

        // Reuse of an already-revoked token indicates potential theft: revoke all sessions for this user.
        if (stored.isRevoked()) {
            refreshTokenRepository.revokeAllActiveTokensForUser(user.getId(), now);
            throw new BusinessException("Refresh token was already revoked. Please log in again.", HttpStatus.UNAUTHORIZED);
        }

        if (stored.isExpired(now)) {
            stored.setRevokedAt(now);
            refreshTokenRepository.save(stored);
            throw new BusinessException("Refresh token has expired. Please log in again.", HttpStatus.UNAUTHORIZED);
        }

        if (user.getStatus() != UserStatus.ACTIVE || !user.isEmailVerified()) {
            throw new BusinessException("Account is not active or verified", HttpStatus.FORBIDDEN);
        }

        stored.setRevokedAt(now);
        refreshTokenRepository.save(stored);

        String replacementToken = issueRefreshToken(user);
        return new RotatedTokenPair(user, replacementToken);
    }

    @Transactional
    public void revokeRefreshToken(String rawRefreshToken) {
        refreshTokenRepository.findByTokenHash(TokenHashUtil.sha256Hex(rawRefreshToken))
                .ifPresent(token -> {
                    if (!token.isRevoked()) {
                        token.setRevokedAt(LocalDateTime.now());
                        refreshTokenRepository.save(token);
                    }
                });
    }

    @Transactional
    public void revokeAllRefreshTokensForUser(Long userId) {
        refreshTokenRepository.revokeAllActiveTokensForUser(userId, LocalDateTime.now());
    }
}
