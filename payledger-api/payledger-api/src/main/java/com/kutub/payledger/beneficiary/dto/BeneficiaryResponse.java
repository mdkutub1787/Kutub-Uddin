package com.kutub.payledger.beneficiary.dto;

import com.kutub.payledger.beneficiary.entity.Beneficiary;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class BeneficiaryResponse {

    private Long id;
    private String walletNumber;
    private String nickname;
    private String recipientName;
    private LocalDateTime createdAt;

    public static BeneficiaryResponse from(Beneficiary beneficiary) {
        return BeneficiaryResponse.builder()
                .id(beneficiary.getId())
                .walletNumber(beneficiary.getWalletNumber())
                .nickname(beneficiary.getNickname())
                .recipientName(beneficiary.getRecipientName())
                .createdAt(beneficiary.getCreatedAt())
                .build();
    }
}
