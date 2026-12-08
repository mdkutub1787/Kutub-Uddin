package com.kutub.payledger.beneficiary.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class UpdateBeneficiaryRequest {

    @NotBlank(message = "Nickname is required")
    @Size(min = 2, max = 80, message = "Nickname must be between 2 and 80 characters")
    private String nickname;
}
