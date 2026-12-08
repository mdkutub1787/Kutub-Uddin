package com.kutub.payledger.auth.service;

import com.kutub.payledger.auth.entity.OtpVerificationCode;
import com.kutub.payledger.auth.enums.OtpPurpose;
import com.kutub.payledger.auth.repository.OtpVerificationCodeRepository;
import com.kutub.payledger.common.exception.BusinessException;
import com.kutub.payledger.common.util.TokenHashUtil;
import com.kutub.payledger.user.entity.AppUser;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDateTime;

/**
 * Generates, rate-limits, and verifies SHA-256 hashed 6-digit OTP codes
 * for email verification and password resets.
 */
@Service
@RequiredArgsConstructor
public class OtpService {

    private static final int MAX_ATTEMPTS = 5;
    private static final SecureRandom RANDOM = new SecureRandom();

    private final OtpVerificationCodeRepository otpRepository;
    private final EmailService emailService;

    @Value("${app.verification.code-expiry-minutes:10}")
    private long codeExpiryMinutes = 10L;

    @Value("${app.verification.resend-cooldown-seconds:60}")
    private long resendCooldownSeconds = 60L;

    @Value("${app.verification.store-plain-code-for-dev:false}")
    private boolean storePlainCodeForDev = false;

    @Transactional
    public void generateAndSendOtp(AppUser user, OtpPurpose purpose, boolean enforceResendCooldown) {
        LocalDateTime now = LocalDateTime.now();
        if (enforceResendCooldown) {
            otpRepository.findTopByUserIdAndPurposeOrderByCreatedAtDesc(user.getId(), purpose)
                    .ifPresent(latest -> {
                        if (latest.getCreatedAt().plusSeconds(resendCooldownSeconds).isAfter(now)) {
                            throw new BusinessException(
                                    "Please wait before requesting another code",
                                    HttpStatus.TOO_MANY_REQUESTS
                            );
                        }
                    });
        }

        otpRepository.invalidateActiveOtpsForUser(user.getId(), purpose, now);

        String rawOtpCode = String.format("%06d", 100_000 + RANDOM.nextInt(900_000));
        OtpVerificationCode entity = OtpVerificationCode.builder()
                .user(user)
                .purpose(purpose)
                .codeHash(TokenHashUtil.sha256Hex(rawOtpCode))
                .otpCode(storePlainCodeForDev ? rawOtpCode : null)
                .expiresAt(now.plusMinutes(codeExpiryMinutes))
                .attempts(0)
                .build();
        otpRepository.save(entity);

        emailService.sendOtpEmail(user.getEmail(), user.getFullName(), rawOtpCode, codeExpiryMinutes, purpose);
    }

    @Transactional(noRollbackFor = BusinessException.class)
    public void verifyAndConsumeOtp(AppUser user, OtpPurpose purpose, String rawOtpCode) {
        OtpVerificationCode activeOtp = otpRepository
                .findTopByUserIdAndPurposeAndUsedAtIsNullOrderByCreatedAtDesc(user.getId(), purpose)
                .orElseThrow(() -> new BusinessException(
                        "No active code found. Please request a new code.",
                        HttpStatus.BAD_REQUEST
                ));

        LocalDateTime now = LocalDateTime.now();
        if (activeOtp.getExpiresAt().isBefore(now)) {
            activeOtp.setUsedAt(now);
            otpRepository.save(activeOtp);
            throw new BusinessException(
                    "Code has expired. Please request a new code.",
                    HttpStatus.BAD_REQUEST
            );
        }

        if (activeOtp.getAttempts() >= MAX_ATTEMPTS) {
            activeOtp.setUsedAt(now);
            otpRepository.save(activeOtp);
            throw new BusinessException(
                    "Too many failed attempts. Please request a new code.",
                    HttpStatus.TOO_MANY_REQUESTS
            );
        }

        if (!TokenHashUtil.matchesSha256(rawOtpCode.trim(), activeOtp.getCodeHash())) {
            int updatedAttempts = activeOtp.getAttempts() + 1;
            activeOtp.setAttempts(updatedAttempts);
            if (updatedAttempts >= MAX_ATTEMPTS) {
                activeOtp.setUsedAt(now);
            }
            otpRepository.save(activeOtp);
            throw new BusinessException("Invalid verification code", HttpStatus.BAD_REQUEST);
        }

        activeOtp.setUsedAt(now);
        otpRepository.save(activeOtp);
    }
}
