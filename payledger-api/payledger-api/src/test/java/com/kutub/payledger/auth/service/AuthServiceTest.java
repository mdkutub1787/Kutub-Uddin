package com.kutub.payledger.auth.service;

import com.kutub.payledger.auth.dto.AuthResponse;
import com.kutub.payledger.auth.dto.LoginRequest;
import com.kutub.payledger.auth.dto.RegisterRequest;
import com.kutub.payledger.auth.dto.RegistrationResponse;
import com.kutub.payledger.auth.dto.ResetPasswordRequest;
import com.kutub.payledger.auth.dto.VerifyEmailRequest;
import com.kutub.payledger.auth.enums.OtpPurpose;
import com.kutub.payledger.common.exception.BusinessException;
import com.kutub.payledger.security.AppUserDetails;
import com.kutub.payledger.security.JwtService;
import com.kutub.payledger.user.entity.AppUser;
import com.kutub.payledger.user.enums.UserRole;
import com.kutub.payledger.user.enums.UserStatus;
import com.kutub.payledger.user.repository.AppUserRepository;
import com.kutub.payledger.wallet.entity.Wallet;
import com.kutub.payledger.wallet.repository.WalletRepository;
import com.kutub.payledger.wallet.service.WalletService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class AuthServiceTest {

    @Mock
    private AppUserRepository appUserRepository;
    @Mock
    private WalletRepository walletRepository;
    @Mock
    private WalletService walletService;
    @Mock
    private OtpService otpService;
    @Mock
    private RefreshTokenService refreshTokenService;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private JwtService jwtService;
    @Mock
    private AuthenticationManager authenticationManager;

    @InjectMocks
    private AuthService authService;

    @Test
    void registerUserCreatesUserWalletAndSendsOtp() {
        RegisterRequest request = new RegisterRequest();
        request.setFirstName("Kutub");
        request.setLastName("Uddin");
        request.setUsername("Kutub");
        request.setEmail("MdKutub150@gmail.com");
        request.setPhone("01811111111");
        request.setPassword("Pass1234");

        when(appUserRepository.existsByEmail("mdkutub150@gmail.com")).thenReturn(false);
        when(appUserRepository.existsByUsername("kutub")).thenReturn(false);
        when(appUserRepository.existsByPhone("01811111111")).thenReturn(false);
        when(passwordEncoder.encode("Pass1234")).thenReturn("hashed");
        when(appUserRepository.save(any(AppUser.class))).thenAnswer(inv -> {
            AppUser u = inv.getArgument(0);
            u.setId(1L);
            return u;
        });
        Wallet wallet = Wallet.builder().id(10L).walletNumber("PL123456789012").build();
        when(walletService.createDefaultWallet(any(AppUser.class))).thenReturn(wallet);
        when(jwtService.generateAccessToken(any(AppUserDetails.class))).thenReturn("reg-jwt-token");
        when(jwtService.getAccessTokenExpirationMs()).thenReturn(900000L);

        RegistrationResponse response = authService.registerUser(request);

        assertThat(response.getAccessToken()).isEqualTo("reg-jwt-token");
        assertThat(response.getTokenType()).isEqualTo("Bearer");
        assertThat(response.isVerificationRequired()).isTrue();
        assertThat(response.getUser().getFirstName()).isEqualTo("Kutub");
        assertThat(response.getUser().getLastName()).isEqualTo("Uddin");
        assertThat(response.getUser().getUsername()).isEqualTo("kutub");
        assertThat(response.getUser().getFullName()).isEqualTo("Kutub Uddin");
        verify(otpService).generateAndSendOtp(any(AppUser.class), any(), any(Boolean.class));
    }

    @Test
    void registerUserRejectsDuplicateUsername() {
        RegisterRequest request = new RegisterRequest();
        request.setFirstName("Kutub");
        request.setLastName("Uddin");
        request.setUsername("kutub");
        request.setEmail("new@payledger.com");
        request.setPassword("Pass1234");

        when(appUserRepository.existsByEmail("new@payledger.com")).thenReturn(false);
        when(appUserRepository.existsByUsername("kutub")).thenReturn(true);

        assertThatThrownBy(() -> authService.registerUser(request))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void loginUserSupportsUsernameAndRejectsUnverifiedEmail() {
        AppUser unverified = buildUser(false);
        LoginRequest request = new LoginRequest();
        request.setIdentifier("kutub");
        request.setPassword("Pass1234");

        when(appUserRepository.findByEmailOrUsername("kutub", "kutub")).thenReturn(Optional.of(unverified));

        assertThatThrownBy(() -> authService.loginUser(request))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    void loginUserSucceedsWithUsernameWhenVerified() {
        AppUser verified = buildUser(true);
        Wallet wallet = Wallet.builder().id(5L).user(verified).walletNumber("PL123456789012").build();
        LoginRequest request = new LoginRequest();
        request.setIdentifier("kutub");
        request.setPassword("Pass1234");

        when(appUserRepository.findByEmailOrUsername("kutub", "kutub")).thenReturn(Optional.of(verified));
        when(walletRepository.findByUserIdAndCurrency(1L, "BDT")).thenReturn(Optional.of(wallet));
        when(refreshTokenService.issueRefreshToken(verified)).thenReturn("raw-refresh-token");
        when(jwtService.generateAccessToken(any(AppUserDetails.class))).thenReturn("jwt-token");
        when(jwtService.getAccessTokenExpirationMs()).thenReturn(900000L);

        AuthResponse response = authService.loginUser(request);

        assertThat(response.getAccessToken()).isEqualTo("jwt-token");
        assertThat(response.getRefreshToken()).isEqualTo("raw-refresh-token");
        assertThat(response.getUser().getUsername()).isEqualTo("kutub");
    }

    @Test
    void verifyEmailWithOtpMarksUserVerifiedAndReturnsAccessAndRefreshTokens() {
        AppUser user = buildUser(false);
        Wallet wallet = Wallet.builder().id(5L).user(user).walletNumber("PL123456789012").build();

        VerifyEmailRequest request = new VerifyEmailRequest();
        request.setEmail("kutub@payledger.com");
        request.setCode("123456");

        when(appUserRepository.findByEmail("kutub@payledger.com")).thenReturn(Optional.of(user));
        when(appUserRepository.save(any(AppUser.class))).thenAnswer(inv -> inv.getArgument(0));
        when(walletRepository.findByUserIdAndCurrency(1L, "BDT")).thenReturn(Optional.of(wallet));
        when(refreshTokenService.issueRefreshToken(user)).thenReturn("raw-refresh-token");
        when(jwtService.generateAccessToken(any(AppUserDetails.class))).thenReturn("jwt-token");
        when(jwtService.getAccessTokenExpirationMs()).thenReturn(900000L);

        AuthResponse response = authService.verifyEmailWithOtp(request);

        verify(otpService).verifyAndConsumeOtp(user, OtpPurpose.EMAIL_VERIFICATION, "123456");
        assertThat(user.isEmailVerified()).isTrue();
        assertThat(response.getAccessToken()).isEqualTo("jwt-token");
        assertThat(response.getRefreshToken()).isEqualTo("raw-refresh-token");
    }

    @Test
    void resetPasswordWithOtpUpdatesHashAndRevokesAllRefreshTokens() {
        AppUser user = buildUser(true);
        ResetPasswordRequest request = new ResetPasswordRequest();
        request.setEmail("kutub@payledger.com");
        request.setCode("654321");
        request.setNewPassword("NewStrong123");

        when(appUserRepository.findByEmail("kutub@payledger.com")).thenReturn(Optional.of(user));
        when(passwordEncoder.encode("NewStrong123")).thenReturn("encoded-new");

        authService.resetPasswordWithOtp(request);

        verify(otpService).verifyAndConsumeOtp(user, OtpPurpose.PASSWORD_RESET, "654321");
        assertThat(user.getPasswordHash()).isEqualTo("encoded-new");
        verify(appUserRepository).save(user);
        verify(refreshTokenService).revokeAllRefreshTokensForUser(1L);
    }

    private AppUser buildUser(boolean verified) {
        return AppUser.builder()
                .id(1L)
                .firstName("Kutub")
                .lastName("Uddin")
                .username("kutub")
                .email("kutub@payledger.com")
                .passwordHash("hash")
                .role(UserRole.USER)
                .status(UserStatus.ACTIVE)
                .emailVerified(verified)
                .build();
    }
}
