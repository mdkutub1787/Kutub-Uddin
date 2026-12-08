package com.kutub.payledger.user.service;

import com.kutub.payledger.auth.service.RefreshTokenService;
import com.kutub.payledger.common.exception.BusinessException;
import com.kutub.payledger.user.dto.ChangePasswordRequest;
import com.kutub.payledger.user.dto.UpdateProfileRequest;
import com.kutub.payledger.user.dto.UserProfileResponse;
import com.kutub.payledger.user.entity.AppUser;
import com.kutub.payledger.user.enums.UserRole;
import com.kutub.payledger.user.enums.UserStatus;
import com.kutub.payledger.user.repository.AppUserRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class UserServiceTest {

    @Mock
    private AppUserRepository appUserRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private RefreshTokenService refreshTokenService;

    @InjectMocks
    private UserService userService;

    @Test
    void updateUserProfileUpdatesNamesAndPhoneWhenUnique() {
        AppUser user = buildUser();
        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setFirstName("Md Kutub");
        request.setLastName("Uddin");
        request.setPhone("01711000099");

        when(appUserRepository.findById(1L)).thenReturn(Optional.of(user));
        when(appUserRepository.existsByPhoneAndIdNot("01711000099", 1L)).thenReturn(false);
        when(appUserRepository.save(any(AppUser.class))).thenAnswer(inv -> inv.getArgument(0));

        UserProfileResponse response = userService.updateUserProfile(1L, request);

        assertThat(response.getFirstName()).isEqualTo("Md Kutub");
        assertThat(response.getLastName()).isEqualTo("Uddin");
        assertThat(response.getFullName()).isEqualTo("Md Kutub Uddin");
        assertThat(response.getPhone()).isEqualTo("01711000099");
    }

    @Test
    void updateUserProfileRejectsDuplicatePhone() {
        AppUser user = buildUser();
        UpdateProfileRequest request = new UpdateProfileRequest();
        request.setFirstName("Kutub");
        request.setLastName("Uddin");
        request.setPhone("01711000002");

        when(appUserRepository.findById(1L)).thenReturn(Optional.of(user));
        when(appUserRepository.existsByPhoneAndIdNot("01711000002", 1L)).thenReturn(true);

        assertThatThrownBy(() -> userService.updateUserProfile(1L, request))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void changeUserPasswordVerifiesCurrentUpdatesHashAndRevokesSessions() {
        AppUser user = buildUser();
        ChangePasswordRequest request = new ChangePasswordRequest();
        request.setCurrentPassword("OldPass123");
        request.setNewPassword("NewPass123");

        when(appUserRepository.findById(1L)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("OldPass123", "encoded-old")).thenReturn(true);
        when(passwordEncoder.matches("NewPass123", "encoded-old")).thenReturn(false);
        when(passwordEncoder.encode("NewPass123")).thenReturn("encoded-new");

        userService.changeUserPassword(1L, request);

        assertThat(user.getPasswordHash()).isEqualTo("encoded-new");
        verify(appUserRepository).save(user);
        verify(refreshTokenService).revokeAllRefreshTokensForUser(1L);
    }

    @Test
    void changeUserPasswordRejectsWrongCurrentPassword() {
        AppUser user = buildUser();
        ChangePasswordRequest request = new ChangePasswordRequest();
        request.setCurrentPassword("Wrong123");
        request.setNewPassword("NewPass123");

        when(appUserRepository.findById(1L)).thenReturn(Optional.of(user));
        when(passwordEncoder.matches("Wrong123", "encoded-old")).thenReturn(false);

        assertThatThrownBy(() -> userService.changeUserPassword(1L, request))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }

    private AppUser buildUser() {
        return AppUser.builder()
                .id(1L)
                .firstName("Kutub")
                .lastName("Uddin")
                .username("kutub")
                .email("kutub@payledger.com")
                .phone("01711000001")
                .passwordHash("encoded-old")
                .role(UserRole.USER)
                .status(UserStatus.ACTIVE)
                .emailVerified(true)
                .build();
    }
}
