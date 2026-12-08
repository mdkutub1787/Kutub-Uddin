package com.kutub.payledger.ledger.dto;

import com.kutub.payledger.ledger.enums.TransactionStatus;
import com.kutub.payledger.ledger.enums.TransactionType;
import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Getter
@Builder
public class TransactionReceiptResponse {

    private String referenceId;
    private TransactionType type;
    private TransactionStatus status;
    private BigDecimal amount;
    private String currency;
    private String sourceWalletNumber;
    private String sourceOwnerName;
    private String destinationWalletNumber;
    private String destinationOwnerName;
    private String description;
    private LocalDateTime transactionTimestamp;
    private List<LedgerEntryResponse> ledgerEntries;
}
