package com.kutub.payledger.auth.dto;

import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class UsernameAvailabilityResponse {

    private String username;
    private boolean available;
}
