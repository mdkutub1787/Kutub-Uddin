package com.kutub.payledger.auth.controller;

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
import com.kutub.payledger.auth.service.AuthService;
import com.kutub.payledger.auth.service.RefreshTokenService;
import com.kutub.payledger.common.dto.ApiResponse;
import com.kutub.payledger.security.AppUserDetails;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final RefreshTokenService refreshTokenService;

    @GetMapping("/check-username")
    public ResponseEntity<ApiResponse<UsernameAvailabilityResponse>> checkUsernameAvailability(
            @RequestParam String username) {
        UsernameAvailabilityResponse response = authService.checkUsernameAvailability(username);
        return ResponseEntity.ok(ApiResponse.ok("Username availability checked", response));
    }

    @PostMapping("/register")
    public ResponseEntity<ApiResponse<RegistrationResponse>> registerUser(
            @Valid @RequestBody RegisterRequest request) {
        RegistrationResponse response = authService.registerUser(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok(
                        "Account registered. Please verify your email with the 6-digit code sent to your inbox.",
                        response
                ));
    }

    @PostMapping("/verify-email")
    public ResponseEntity<ApiResponse<AuthResponse>> verifyEmail(
            @Valid @RequestBody VerifyEmailRequest request) {
        AuthResponse response = authService.verifyEmailWithOtp(request);
        return ResponseEntity.ok(ApiResponse.ok("Email verified successfully", response));
    }

    @PostMapping("/resend-verification")
    public ResponseEntity<ApiResponse<Void>> resendVerificationOtp(
            @Valid @RequestBody ResendVerificationRequest request) {
        authService.resendEmailVerificationOtp(request);
        return ResponseEntity.ok(ApiResponse.ok("Verification code sent to your email", null));
    }

    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> loginUser(@Valid @RequestBody LoginRequest request) {
        AuthResponse response = authService.loginUser(request);
        return ResponseEntity.ok(ApiResponse.ok("Login successful", response));
    }

    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<AuthResponse>> refreshAccessToken(
            @Valid @RequestBody RefreshTokenRequest request) {
        AuthResponse response = authService.refreshAccessToken(request);
        return ResponseEntity.ok(ApiResponse.ok("Token refreshed", response));
    }

    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Void>> logoutSession(@Valid @RequestBody LogoutRequest request) {
        authService.logoutSession(request);
        return ResponseEntity.ok(ApiResponse.ok("Logged out successfully", null));
    }

    @PostMapping("/logout-all")
    public ResponseEntity<ApiResponse<Void>> logoutAllSessions(
            @AuthenticationPrincipal AppUserDetails principal) {
        refreshTokenService.revokeAllRefreshTokensForUser(principal.getId());
        return ResponseEntity.ok(ApiResponse.ok("Logged out from all devices", null));
    }

    @PostMapping("/forgot-password")
    public ResponseEntity<ApiResponse<Void>> requestPasswordReset(
            @Valid @RequestBody ForgotPasswordRequest request) {
        authService.requestPasswordResetOtp(request);
        return ResponseEntity.ok(ApiResponse.ok(
                "If an active account exists for this email, a password reset code has been sent.",
                null
        ));
    }

    @PostMapping("/reset-password")
    public ResponseEntity<ApiResponse<Void>> resetPassword(
            @Valid @RequestBody ResetPasswordRequest request) {
        authService.resetPasswordWithOtp(request);
        return ResponseEntity.ok(ApiResponse.ok("Password reset successfully", null));
    }
}
