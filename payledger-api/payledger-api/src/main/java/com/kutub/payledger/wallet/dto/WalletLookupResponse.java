package com.kutub.payledger.wallet.dto;

import com.kutub.payledger.wallet.entity.Wallet;
import com.kutub.payledger.wallet.enums.WalletStatus;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class WalletLookupResponse {

    private String walletNumber;
    private String ownerName;
    private String phone;
    private String currency;
    private WalletStatus status;

    public static WalletLookupResponse from(Wallet wallet) {
        return WalletLookupResponse.builder()
                .walletNumber(wallet.getWalletNumber())
                .ownerName(wallet.getUser().getFullName())
                .phone(wallet.getUser().getPhone())
                .currency(wallet.getCurrency())
                .status(wallet.getStatus())
                .build();
    }
}
