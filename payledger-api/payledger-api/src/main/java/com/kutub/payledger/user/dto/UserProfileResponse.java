package com.kutub.payledger.user.dto;

import com.kutub.payledger.user.entity.AppUser;
import com.kutub.payledger.user.enums.UserRole;
import com.kutub.payledger.user.enums.UserStatus;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class UserProfileResponse {

    private Long id;
    private String firstName;
    private String lastName;
    private String fullName;
    private String username;
    private String email;
    private String phone;
    private UserRole role;
    private UserStatus status;
    private boolean emailVerified;
    private LocalDateTime createdAt;

    public static UserProfileResponse from(AppUser user) {
        return UserProfileResponse.builder()
                .id(user.getId())
                .firstName(user.getFirstName())
                .lastName(user.getLastName())
                .fullName(user.getFullName())
                .username(user.getUsername())
                .email(user.getEmail())
                .phone(user.getPhone())
                .role(user.getRole())
                .status(user.getStatus())
                .emailVerified(user.isEmailVerified())
                .createdAt(user.getCreatedAt())
                .build();
    }
}
