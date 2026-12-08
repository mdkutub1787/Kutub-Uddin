package com.kutub.payledger.ledger.controller;

import com.kutub.payledger.common.dto.ApiResponse;
import com.kutub.payledger.common.dto.PageResponse;
import com.kutub.payledger.ledger.dto.DepositRequest;
import com.kutub.payledger.ledger.dto.LedgerEntryResponse;
import com.kutub.payledger.ledger.dto.TransactionReceiptResponse;
import com.kutub.payledger.ledger.dto.TransferQuoteResponse;
import com.kutub.payledger.ledger.dto.TransferRequest;
import com.kutub.payledger.ledger.dto.WalletTransactionResponse;
import com.kutub.payledger.ledger.dto.WithdrawRequest;
import com.kutub.payledger.ledger.service.LedgerService;
import com.kutub.payledger.security.AppUserDetails;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;

@RestController
@RequestMapping("/api/transactions")
@RequiredArgsConstructor
public class TransactionController {

    private final LedgerService ledgerService;

    @GetMapping("/quote")
    public ResponseEntity<ApiResponse<TransferQuoteResponse>> getTransferQuote(
            @RequestParam BigDecimal amount,
            @RequestParam(defaultValue = "BDT") String currency) {
        TransferQuoteResponse quote = ledgerService.calculateTransferQuote(amount, currency);
        return ResponseEntity.ok(ApiResponse.ok("Transfer quote calculated", quote));
    }

    @PreAuthorize("hasRole('ADMIN')")
    @PostMapping("/deposit")
    public ResponseEntity<ApiResponse<WalletTransactionResponse>> depositToWallet(
            @AuthenticationPrincipal AppUserDetails principal,
            @Valid @RequestBody DepositRequest request) {
        WalletTransactionResponse response = ledgerService.depositToWallet(principal.getId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Deposit completed", response));
    }

    @PostMapping("/withdraw")
    public ResponseEntity<ApiResponse<WalletTransactionResponse>> withdrawFromWallet(
            @AuthenticationPrincipal AppUserDetails principal,
            @Valid @RequestBody WithdrawRequest request) {
        WalletTransactionResponse response = ledgerService.withdrawFromWallet(principal.getId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Withdrawal completed", response));
    }

    @PostMapping("/transfer")
    public ResponseEntity<ApiResponse<WalletTransactionResponse>> transferBetweenWallets(
            @AuthenticationPrincipal AppUserDetails principal,
            @Valid @RequestBody TransferRequest request) {
        WalletTransactionResponse response = ledgerService.transferBetweenWallets(principal.getId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Transfer completed", response));
    }

    @GetMapping("/wallet/{walletNumber}")
    public ResponseEntity<ApiResponse<PageResponse<WalletTransactionResponse>>> getWalletTransactionHistory(
            @AuthenticationPrincipal AppUserDetails principal,
            @PathVariable String walletNumber,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        PageResponse<WalletTransactionResponse> result = ledgerService.getTransactionHistoryForWallet(
                principal.getId(), walletNumber, buildPageable(page, size));
        return ResponseEntity.ok(ApiResponse.ok("Transactions fetched", result));
    }

    @GetMapping("/wallet/{walletNumber}/ledger")
    public ResponseEntity<ApiResponse<PageResponse<LedgerEntryResponse>>> getWalletLedgerStatement(
            @AuthenticationPrincipal AppUserDetails principal,
            @PathVariable String walletNumber,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        PageResponse<LedgerEntryResponse> result = ledgerService.getLedgerStatementForWallet(
                principal.getId(), walletNumber, buildPageable(page, size));
        return ResponseEntity.ok(ApiResponse.ok("Ledger entries fetched", result));
    }

    @GetMapping("/{referenceId}")
    public ResponseEntity<ApiResponse<WalletTransactionResponse>> getTransactionDetails(
            @AuthenticationPrincipal AppUserDetails principal,
            @PathVariable String referenceId) {
        WalletTransactionResponse result =
                ledgerService.getTransactionDetailsByReferenceId(principal.getId(), referenceId);
        return ResponseEntity.ok(ApiResponse.ok("Transaction fetched", result));
    }

    @GetMapping("/{referenceId}/receipt")
    public ResponseEntity<ApiResponse<TransactionReceiptResponse>> getTransactionReceipt(
            @AuthenticationPrincipal AppUserDetails principal,
            @PathVariable String referenceId) {
        TransactionReceiptResponse receipt = ledgerService.getTransactionReceipt(principal.getId(), referenceId);
        return ResponseEntity.ok(ApiResponse.ok("Transaction receipt fetched", receipt));
    }

    private PageRequest buildPageable(int page, int size) {
        return PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
    }
}
