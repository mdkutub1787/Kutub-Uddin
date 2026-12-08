package com.kutub.payledger.auth.dto;

import com.kutub.payledger.user.dto.UserProfileResponse;
import com.kutub.payledger.wallet.dto.WalletResponse;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class AuthResponse {

    private String accessToken;
    private String refreshToken;
    private String tokenType;
    private long expiresInMs;
    private UserProfileResponse user;
    private WalletResponse wallet;
}
