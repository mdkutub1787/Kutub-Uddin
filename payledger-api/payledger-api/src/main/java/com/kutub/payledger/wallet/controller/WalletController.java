package com.kutub.payledger.wallet.controller;

import com.kutub.payledger.common.dto.ApiResponse;
import com.kutub.payledger.security.AppUserDetails;
import com.kutub.payledger.wallet.dto.CreateWalletRequest;
import com.kutub.payledger.wallet.dto.WalletLookupResponse;
import com.kutub.payledger.wallet.dto.WalletResponse;
import com.kutub.payledger.wallet.service.WalletService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/wallets")
@RequiredArgsConstructor
public class WalletController {

    private final WalletService walletService;

    @PostMapping
    public ResponseEntity<ApiResponse<WalletResponse>> openWallet(
            @AuthenticationPrincipal AppUserDetails principal,
            @Valid @RequestBody CreateWalletRequest request) {
        WalletResponse wallet = walletService.openCurrencyWallet(principal.getId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Wallet created successfully", wallet));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<WalletResponse>>> getMyWallets(
            @AuthenticationPrincipal AppUserDetails principal) {
        List<WalletResponse> wallets = walletService.getWalletsForUser(principal.getId());
        return ResponseEntity.ok(ApiResponse.ok("Wallets fetched", wallets));
    }

    @GetMapping("/lookup")
    public ResponseEntity<ApiResponse<WalletLookupResponse>> lookupRecipientWallet(
            @AuthenticationPrincipal AppUserDetails principal,
            @RequestParam("target") String target,
            @RequestParam(value = "currency", defaultValue = "BDT") String currency) {
        WalletLookupResponse recipient = walletService.lookupRecipientWallet(principal.getId(), target, currency);
        return ResponseEntity.ok(ApiResponse.ok("Recipient wallet found", recipient));
    }

    @GetMapping("/{walletNumber}")
    public ResponseEntity<ApiResponse<WalletResponse>> getMyWalletDetails(
            @AuthenticationPrincipal AppUserDetails principal,
            @PathVariable String walletNumber) {
        WalletResponse wallet = walletService.getWalletDetailsForOwner(principal.getId(), walletNumber);
        return ResponseEntity.ok(ApiResponse.ok("Wallet fetched", wallet));
    }
}
