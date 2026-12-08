package com.kutub.payledger.user.controller;

import com.kutub.payledger.common.dto.ApiResponse;
import com.kutub.payledger.security.AppUserDetails;
import com.kutub.payledger.user.dto.ChangePasswordRequest;
import com.kutub.payledger.user.dto.UpdateProfileRequest;
import com.kutub.payledger.user.dto.UserProfileResponse;
import com.kutub.payledger.user.service.UserService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;

    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserProfileResponse>> getMyProfile(
            @AuthenticationPrincipal AppUserDetails principal) {
        UserProfileResponse profile = userService.getUserProfile(principal.getId());
        return ResponseEntity.ok(ApiResponse.ok("User profile fetched", profile));
    }

    @PutMapping("/me")
    public ResponseEntity<ApiResponse<UserProfileResponse>> updateMyProfile(
            @AuthenticationPrincipal AppUserDetails principal,
            @Valid @RequestBody UpdateProfileRequest request) {
        UserProfileResponse updated = userService.updateUserProfile(principal.getId(), request);
        return ResponseEntity.ok(ApiResponse.ok("Profile updated successfully", updated));
    }

    @PatchMapping("/me/password")
    public ResponseEntity<ApiResponse<Void>> changeMyPassword(
            @AuthenticationPrincipal AppUserDetails principal,
            @Valid @RequestBody ChangePasswordRequest request) {
        userService.changeUserPassword(principal.getId(), request);
        return ResponseEntity.ok(ApiResponse.ok("Password changed successfully", null));
    }
}
