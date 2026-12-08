package com.kutub.payledger.auth.service;

import com.kutub.payledger.auth.entity.OtpVerificationCode;
import com.kutub.payledger.auth.enums.OtpPurpose;
import com.kutub.payledger.auth.repository.OtpVerificationCodeRepository;
import com.kutub.payledger.common.exception.BusinessException;
import com.kutub.payledger.common.util.TokenHashUtil;
import com.kutub.payledger.user.entity.AppUser;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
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
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class OtpServiceTest {

    @Mock
    private OtpVerificationCodeRepository otpRepository;
    @Mock
    private EmailService emailService;

    @InjectMocks
    private OtpService otpService;

    @Test
    void generateAndSendOtpHashesSixDigitCodeAndSendsEmail() {
        AppUser user = buildUser();

        otpService.generateAndSendOtp(user, OtpPurpose.EMAIL_VERIFICATION, false);

        ArgumentCaptor<OtpVerificationCode> savedCaptor = ArgumentCaptor.forClass(OtpVerificationCode.class);
        ArgumentCaptor<String> codeCaptor = ArgumentCaptor.forClass(String.class);
        verify(otpRepository).invalidateActiveOtpsForUser(
                eq(1L), eq(OtpPurpose.EMAIL_VERIFICATION), any(LocalDateTime.class));
        verify(otpRepository).save(savedCaptor.capture());
        verify(emailService).sendOtpEmail(
                eq("kutub@payledger.com"),
                eq("Kutub"),
                codeCaptor.capture(),
                eq(10L),
                eq(OtpPurpose.EMAIL_VERIFICATION)
        );

        String rawCode = codeCaptor.getValue();
        assertThat(rawCode).matches("^\\d{6}$");
        assertThat(savedCaptor.getValue().getCodeHash()).isEqualTo(TokenHashUtil.sha256Hex(rawCode));
        assertThat(savedCaptor.getValue().getOtpCode()).isNull();
    }

    @Test
    void verifyAndConsumeOtpMarksCodeUsedWhenValid() {
        AppUser user = buildUser();
        OtpVerificationCode otp = OtpVerificationCode.builder()
                .id(10L)
                .user(user)
                .purpose(OtpPurpose.EMAIL_VERIFICATION)
                .codeHash(TokenHashUtil.sha256Hex("654321"))
                .expiresAt(LocalDateTime.now().plusMinutes(5))
                .attempts(0)
                .build();

        when(otpRepository.findTopByUserIdAndPurposeAndUsedAtIsNullOrderByCreatedAtDesc(
                1L, OtpPurpose.EMAIL_VERIFICATION)).thenReturn(Optional.of(otp));

        otpService.verifyAndConsumeOtp(user, OtpPurpose.EMAIL_VERIFICATION, "654321");

        assertThat(otp.getUsedAt()).isNotNull();
        verify(otpRepository).save(otp);
    }

    @Test
    void verifyAndConsumeOtpIncrementsAttemptsOnMismatch() {
        AppUser user = buildUser();
        OtpVerificationCode otp = OtpVerificationCode.builder()
                .id(10L)
                .user(user)
                .purpose(OtpPurpose.PASSWORD_RESET)
                .codeHash(TokenHashUtil.sha256Hex("654321"))
                .expiresAt(LocalDateTime.now().plusMinutes(5))
                .attempts(0)
                .build();

        when(otpRepository.findTopByUserIdAndPurposeAndUsedAtIsNullOrderByCreatedAtDesc(
                1L, OtpPurpose.PASSWORD_RESET)).thenReturn(Optional.of(otp));

        assertThatThrownBy(() -> otpService.verifyAndConsumeOtp(user, OtpPurpose.PASSWORD_RESET, "111111"))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));

        assertThat(otp.getAttempts()).isEqualTo(1);
        assertThat(otp.getUsedAt()).isNull();
        verify(otpRepository).save(otp);
    }

    @Test
    void resendEnforcesCooldown() {
        AppUser user = buildUser();
        OtpVerificationCode recent = OtpVerificationCode.builder()
                .createdAt(LocalDateTime.now().minusSeconds(10))
                .build();

        when(otpRepository.findTopByUserIdAndPurposeOrderByCreatedAtDesc(
                1L, OtpPurpose.EMAIL_VERIFICATION)).thenReturn(Optional.of(recent));

        assertThatThrownBy(() -> otpService.generateAndSendOtp(user, OtpPurpose.EMAIL_VERIFICATION, true))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus())
                        .isEqualTo(HttpStatus.TOO_MANY_REQUESTS));
    }

    private AppUser buildUser() {
        return AppUser.builder()
                .id(1L)
                .firstName("Kutub")
                .lastName("")
                .email("kutub@payledger.com")
                .passwordHash("hash")
                .emailVerified(false)
                .build();
    }
}
