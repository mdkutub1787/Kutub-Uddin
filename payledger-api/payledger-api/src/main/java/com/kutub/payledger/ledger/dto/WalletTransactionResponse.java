package com.kutub.payledger.ledger.dto;

import com.kutub.payledger.ledger.entity.WalletTransaction;
import com.kutub.payledger.ledger.enums.TransactionStatus;
import com.kutub.payledger.ledger.enums.TransactionType;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Getter
@Builder
public class WalletTransactionResponse {

    private String referenceId;
    private String idempotencyKey;
    private TransactionType type;
    private TransactionStatus status;
    private BigDecimal amount;
    private String currency;
    private String sourceWalletNumber;
    private String destinationWalletNumber;
    private String description;
    private LocalDateTime createdAt;

    public static WalletTransactionResponse from(WalletTransaction transaction) {
        return WalletTransactionResponse.builder()
                .referenceId(transaction.getReferenceId())
                .idempotencyKey(transaction.getIdempotencyKey())
                .type(transaction.getType())
                .status(transaction.getStatus())
                .amount(transaction.getAmount())
                .currency(transaction.getCurrency())
                .sourceWalletNumber(
                        transaction.getSourceWallet() != null ? transaction.getSourceWallet().getWalletNumber() : null)
                .destinationWalletNumber(
                        transaction.getDestinationWallet() != null
                                ? transaction.getDestinationWallet().getWalletNumber()
                                : null)
                .description(transaction.getDescription())
                .createdAt(transaction.getCreatedAt())
                .build();
    }
}
