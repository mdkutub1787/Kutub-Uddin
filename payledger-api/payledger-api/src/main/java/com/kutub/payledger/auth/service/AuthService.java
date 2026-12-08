package com.kutub.payledger.auth.service;

import com.kutub.payledger.auth.dto.AuthResponse;
import com.kutub.payledger.auth.dto.ForgotPasswordRequest;
import com.kutub.payledger.auth.dto.LoginRequest;
import com.kutub.payledger.auth.dto.LogoutRequest;
import com.kutub.payledger.auth.dto.RefreshTokenRequest;
import com.kutub.payledger.auth.dto.RegisterRequest;
import com.kutub.payledger.auth.dto.RegistrationResponse;
import com.kutub.payledger.auth.dto.ResendVerificationRequest;
import com.kutub.payledger.auth.dto.ResetPasswordRequest;
import com.kutub.payledger.auth.dto.UsernameAvailabilityResponse;
import com.kutub.payledger.auth.dto.VerifyEmailRequest;
import com.kutub.payledger.auth.enums.OtpPurpose;
import com.kutub.payledger.common.exception.BusinessException;
import com.kutub.payledger.common.exception.ResourceNotFoundException;
import com.kutub.payledger.security.AppUserDetails;
import com.kutub.payledger.security.JwtService;
import com.kutub.payledger.user.dto.UserProfileResponse;
import com.kutub.payledger.user.entity.AppUser;
import com.kutub.payledger.user.enums.UserRole;
import com.kutub.payledger.user.enums.UserStatus;
import com.kutub.payledger.user.repository.AppUserRepository;
import com.kutub.payledger.wallet.dto.WalletResponse;
import com.kutub.payledger.wallet.entity.Wallet;
import com.kutub.payledger.wallet.repository.WalletRepository;
import com.kutub.payledger.wallet.service.WalletService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

/**
 * Coordinates user registration, email OTP verification, email-or-username login,
 * token refresh, logout, and password reset flows.
 */
@Service
@RequiredArgsConstructor
public class AuthService {

    private final AppUserRepository appUserRepository;
    private final WalletRepository walletRepository;
    private final WalletService walletService;
    private final OtpService otpService;
    private final RefreshTokenService refreshTokenService;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuthenticationManager authenticationManager;

    @Transactional(readOnly = true)
    public UsernameAvailabilityResponse checkUsernameAvailability(String rawUsername) {
        String normalized = normalizeIdentifier(rawUsername);
        boolean isValidFormat = normalized.matches("^[a-z0-9._]{3,30}$");
        boolean available = isValidFormat && !appUserRepository.existsByUsername(normalized);
        return UsernameAvailabilityResponse.builder()
                .username(normalized)
                .available(available)
                .build();
    }

    @Transactional
    public RegistrationResponse registerUser(RegisterRequest request) {
        String normalizedEmail = normalizeIdentifier(request.getEmail());
        if (appUserRepository.existsByEmail(normalizedEmail)) {
            throw new BusinessException("Email is already registered", HttpStatus.CONFLICT);
        }

        String normalizedUsername = normalizeIdentifier(request.getUsername());
        if (appUserRepository.existsByUsername(normalizedUsername)) {
            throw new BusinessException("Username is already taken", HttpStatus.CONFLICT);
        }

        String phone = request.getPhone().trim();
        if (appUserRepository.existsByPhone(phone)) {
            throw new BusinessException("Phone number is already registered", HttpStatus.CONFLICT);
        }

        AppUser user = AppUser.builder()
                .username(normalizedUsername)
                .email(normalizedEmail)
                .phone(phone)
                .passwordHash(passwordEncoder.encode(request.getPassword()))
                .role(UserRole.USER)
                .status(UserStatus.ACTIVE)
                .emailVerified(false)
                .build();
        user.updateNames(request.getFirstName(), request.getLastName());

        AppUser savedUser = appUserRepository.save(user);
        Wallet defaultWallet = walletService.createDefaultWallet(savedUser);
        otpService.generateAndSendOtp(savedUser, OtpPurpose.EMAIL_VERIFICATION, false);
        String accessToken = jwtService.generateAccessToken(new AppUserDetails(savedUser));

        return RegistrationResponse.builder()
                .accessToken(accessToken)
                .tokenType("Bearer")
                .expiresInMs(jwtService.getAccessTokenExpirationMs())
                .verificationRequired(true)
                .user(UserProfileResponse.from(savedUser))
                .wallet(WalletResponse.from(defaultWallet))
                .build();
    }

    @Transactional(noRollbackFor = BusinessException.class)
    public AuthResponse verifyEmailWithOtp(VerifyEmailRequest request) {
        AppUser user = findUserByEmail(request.getEmail());
        if (user.isEmailVerified()) {
            throw new BusinessException("Email is already verified", HttpStatus.BAD_REQUEST);
        }
        otpService.verifyAndConsumeOtp(user, OtpPurpose.EMAIL_VERIFICATION, request.getCode());

        user.setEmailVerified(true);
        AppUser verifiedUser = appUserRepository.save(user);
        Wallet defaultWallet = findDefaultWallet(verifiedUser.getId());
        String refreshToken = refreshTokenService.issueRefreshToken(verifiedUser);
        return buildAuthResponse(verifiedUser, defaultWallet, refreshToken);
    }

    @Transactional
    public void resendEmailVerificationOtp(ResendVerificationRequest request) {
        AppUser user = findUserByEmail(request.getEmail());
        if (user.isEmailVerified()) {
            throw new BusinessException("Email is already verified", HttpStatus.BAD_REQUEST);
        }
        otpService.generateAndSendOtp(user, OtpPurpose.EMAIL_VERIFICATION, true);
    }

    @Transactional
    public AuthResponse loginUser(LoginRequest request) {
        String normalizedIdentifier = normalizeIdentifier(request.getIdentifier());
        authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(normalizedIdentifier, request.getPassword())
        );

        AppUser user = appUserRepository.findByEmailOrUsername(normalizedIdentifier, normalizedIdentifier)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        if (!user.isEmailVerified()) {
            throw new BusinessException(
                    "Email is not verified. Please confirm the verification code sent to your email.",
                    HttpStatus.FORBIDDEN
            );
        }

        Wallet defaultWallet = findDefaultWallet(user.getId());
        String refreshToken = refreshTokenService.issueRefreshToken(user);
        return buildAuthResponse(user, defaultWallet, refreshToken);
    }

    @Transactional(noRollbackFor = BusinessException.class)
    public AuthResponse refreshAccessToken(RefreshTokenRequest request) {
        RefreshTokenService.RotatedTokenPair rotated =
                refreshTokenService.validateAndRotateRefreshToken(request.getRefreshToken());
        Wallet defaultWallet = findDefaultWallet(rotated.user().getId());
        return buildAuthResponse(rotated.user(), defaultWallet, rotated.rawRefreshToken());
    }

    @Transactional
    public void logoutSession(LogoutRequest request) {
        refreshTokenService.revokeRefreshToken(request.getRefreshToken());
    }

    @Transactional
    public void requestPasswordResetOtp(ForgotPasswordRequest request) {
        appUserRepository.findByEmail(normalizeIdentifier(request.getEmail()))
                .filter(user -> user.getStatus() == UserStatus.ACTIVE)
                .ifPresent(user -> otpService.generateAndSendOtp(user, OtpPurpose.PASSWORD_RESET, true));
    }

    @Transactional(noRollbackFor = BusinessException.class)
    public void resetPasswordWithOtp(ResetPasswordRequest request) {
        AppUser user = findUserByEmail(request.getEmail());
        otpService.verifyAndConsumeOtp(user, OtpPurpose.PASSWORD_RESET, request.getCode());

        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        // Confirming a password reset OTP also proves ownership of the registered inbox.
        user.setEmailVerified(true);
        appUserRepository.save(user);
        refreshTokenService.revokeAllRefreshTokensForUser(user.getId());
    }

    private AppUser findUserByEmail(String rawEmail) {
        return appUserRepository.findByEmail(normalizeIdentifier(rawEmail))
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }

    private Wallet findDefaultWallet(Long userId) {
        return walletRepository.findByUserIdAndCurrency(userId, "BDT").orElse(null);
    }

    private AuthResponse buildAuthResponse(AppUser user, Wallet wallet, String refreshToken) {
        String accessToken = jwtService.generateAccessToken(new AppUserDetails(user));
        return AuthResponse.builder()
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .tokenType("Bearer")
                .expiresInMs(jwtService.getAccessTokenExpirationMs())
                .user(UserProfileResponse.from(user))
                .wallet(wallet != null ? WalletResponse.from(wallet) : null)
                .build();
    }

    private String normalizeIdentifier(String value) {
        return value.trim().toLowerCase(Locale.ROOT);
    }
}
