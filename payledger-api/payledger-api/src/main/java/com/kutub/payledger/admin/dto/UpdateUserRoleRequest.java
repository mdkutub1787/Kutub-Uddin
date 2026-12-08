package com.kutub.payledger.admin.dto;

import com.kutub.payledger.user.enums.UserRole;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class UpdateUserRoleRequest {

    @NotBlank(message = "Target phone number or username is required")
    private String target;

    @NotNull(message = "Role is required")
    private UserRole role;
}
