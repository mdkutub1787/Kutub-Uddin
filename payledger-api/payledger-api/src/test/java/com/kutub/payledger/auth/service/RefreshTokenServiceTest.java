package com.kutub.payledger.auth.service;

import com.kutub.payledger.auth.entity.RefreshToken;
import com.kutub.payledger.auth.repository.RefreshTokenRepository;
import com.kutub.payledger.common.exception.BusinessException;
import com.kutub.payledger.common.util.TokenHashUtil;
import com.kutub.payledger.user.entity.AppUser;
import com.kutub.payledger.user.enums.UserStatus;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.time.LocalDateTime;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class RefreshTokenServiceTest {

    @Mock
    private RefreshTokenRepository refreshTokenRepository;

    @InjectMocks
    private RefreshTokenService refreshTokenService;

    @Test
    void validateAndRotateRefreshTokenRevokesOldTokenAndIssuesNewOne() {
        AppUser user = buildActiveUser();
        RefreshToken existing = RefreshToken.builder()
                .id(1L)
                .user(user)
                .tokenHash(TokenHashUtil.sha256Hex("old-token"))
                .expiresAt(LocalDateTime.now().plusDays(5))
                .build();

        when(refreshTokenRepository.findByTokenHash(TokenHashUtil.sha256Hex("old-token")))
                .thenReturn(Optional.of(existing));

        RefreshTokenService.RotatedTokenPair rotated = refreshTokenService.validateAndRotateRefreshToken("old-token");

        assertThat(existing.isRevoked()).isTrue();
        assertThat(rotated.rawRefreshToken()).isNotBlank().isNotEqualTo("old-token");
        verify(refreshTokenRepository, times(2)).save(any(RefreshToken.class));
    }

    @Test
    void reuseOfRevokedTokenRevokesAllUserSessions() {
        AppUser user = buildActiveUser();
        RefreshToken revoked = RefreshToken.builder()
                .id(1L)
                .user(user)
                .tokenHash(TokenHashUtil.sha256Hex("stolen-token"))
                .expiresAt(LocalDateTime.now().plusDays(5))
                .revokedAt(LocalDateTime.now().minusMinutes(1))
                .build();

        when(refreshTokenRepository.findByTokenHash(TokenHashUtil.sha256Hex("stolen-token")))
                .thenReturn(Optional.of(revoked));

        assertThatThrownBy(() -> refreshTokenService.validateAndRotateRefreshToken("stolen-token"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));

        verify(refreshTokenRepository).revokeAllActiveTokensForUser(eq(1L), any(LocalDateTime.class));
    }

    private AppUser buildActiveUser() {
        return AppUser.builder()
                .id(1L)
                .email("kutub@payledger.com")
                .firstName("Kutub")
                .lastName("Uddin")
                .passwordHash("hash")
                .status(UserStatus.ACTIVE)
                .emailVerified(true)
                .build();
    }
}
