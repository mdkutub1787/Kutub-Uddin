package com.kutub.payledger.ledger.dto;

import com.kutub.payledger.ledger.entity.LedgerEntry;
import com.kutub.payledger.ledger.enums.EntryType;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Getter
@Builder
public class LedgerEntryResponse {

    private Long id;
    private String transactionReferenceId;
    private String walletNumber;
    private EntryType entryType;
    private BigDecimal amount;
    private BigDecimal balanceAfter;
    private LocalDateTime createdAt;

    public static LedgerEntryResponse from(LedgerEntry entry) {
        return LedgerEntryResponse.builder()
                .id(entry.getId())
                .transactionReferenceId(entry.getTransaction().getReferenceId())
                .walletNumber(entry.getWallet().getWalletNumber())
                .entryType(entry.getEntryType())
                .amount(entry.getAmount())
                .balanceAfter(entry.getBalanceAfter())
                .createdAt(entry.getCreatedAt())
                .build();
    }
}
