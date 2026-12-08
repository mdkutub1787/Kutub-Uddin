package com.kutub.payledger.user.service;

import com.kutub.payledger.auth.service.RefreshTokenService;
import com.kutub.payledger.common.exception.BusinessException;
import com.kutub.payledger.common.exception.ResourceNotFoundException;
import com.kutub.payledger.user.dto.ChangePasswordRequest;
import com.kutub.payledger.user.dto.UpdateProfileRequest;
import com.kutub.payledger.user.dto.UserProfileResponse;
import com.kutub.payledger.user.entity.AppUser;
import com.kutub.payledger.user.enums.UserRole;
import com.kutub.payledger.user.repository.AppUserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
@RequiredArgsConstructor
public class UserService {

    private final AppUserRepository appUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final RefreshTokenService refreshTokenService;

    @Transactional(readOnly = true)
    public UserProfileResponse getUserProfile(Long userId) {
        return UserProfileResponse.from(findUserById(userId));
    }

    @Transactional
    public UserProfileResponse updateUserProfile(Long userId, UpdateProfileRequest request) {
        AppUser user = findUserById(userId);
        user.updateNames(request.getFirstName(), request.getLastName());

        String normalizedPhone = request.getPhone().trim();
        if (appUserRepository.existsByPhoneAndIdNot(normalizedPhone, userId)) {
            throw new BusinessException("Phone number is already registered", HttpStatus.CONFLICT);
        }
        user.setPhone(normalizedPhone);

        return UserProfileResponse.from(appUserRepository.save(user));
    }

    @Transactional
    public void changeUserPassword(Long userId, ChangePasswordRequest request) {
        AppUser user = findUserById(userId);
        if (!passwordEncoder.matches(request.getCurrentPassword(), user.getPasswordHash())) {
            throw new BusinessException("Current password is incorrect", HttpStatus.BAD_REQUEST);
        }
        if (passwordEncoder.matches(request.getNewPassword(), user.getPasswordHash())) {
            throw new BusinessException(
                    "New password must be different from current password",
                    HttpStatus.BAD_REQUEST
            );
        }

        user.setPasswordHash(passwordEncoder.encode(request.getNewPassword()));
        appUserRepository.save(user);
        refreshTokenService.revokeAllRefreshTokensForUser(userId);
    }

    @Transactional
    public UserProfileResponse updateUserRole(Long actorAdminId, String target, UserRole role) {
        if (role == UserRole.ADMIN) {
            throw new BusinessException("Cannot assign ADMIN role via API", HttpStatus.BAD_REQUEST);
        }
        String trimmed = target.trim();
        AppUser targetUser = appUserRepository
                .findByPhoneOrUsername(trimmed, trimmed.toLowerCase(Locale.ROOT))
                .orElseThrow(() -> new ResourceNotFoundException("User not found: " + trimmed));

        if (targetUser.getId().equals(actorAdminId)) {
            throw new BusinessException("Cannot change your own role", HttpStatus.BAD_REQUEST);
        }
        if (targetUser.getRole() == UserRole.ADMIN) {
            throw new BusinessException("Cannot modify an ADMIN user's role", HttpStatus.BAD_REQUEST);
        }

        targetUser.setRole(role);
        return UserProfileResponse.from(appUserRepository.save(targetUser));
    }

    private AppUser findUserById(Long userId) {
        return appUserRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
    }
}
