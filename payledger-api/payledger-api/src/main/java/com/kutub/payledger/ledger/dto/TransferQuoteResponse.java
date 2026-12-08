package com.kutub.payledger.ledger.dto;

import lombok.Builder;
import lombok.Getter;

import java.math.BigDecimal;

@Getter
@Builder
public class TransferQuoteResponse {

    private String currency;
    private BigDecimal transferAmount;
    private BigDecimal feeRatePercent;
    private BigDecimal feeAmount;
    private BigDecimal totalDebitAmount;
    private BigDecimal recipientReceivesAmount;
}
