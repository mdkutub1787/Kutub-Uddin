package com.kutub.payledger.admin.controller;

import com.kutub.payledger.admin.dto.AdminCashInRequest;
import com.kutub.payledger.admin.dto.UpdateUserRoleRequest;
import com.kutub.payledger.common.dto.ApiResponse;
import com.kutub.payledger.ledger.dto.WalletTransactionResponse;
import com.kutub.payledger.ledger.service.LedgerService;
import com.kutub.payledger.security.AppUserDetails;
import com.kutub.payledger.user.dto.UserProfileResponse;
import com.kutub.payledger.user.service.UserService;
import com.kutub.payledger.wallet.dto.WalletResponse;
import com.kutub.payledger.wallet.enums.WalletStatus;
import com.kutub.payledger.wallet.service.WalletService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Administrative endpoints for wallet risk controls and double-entry transaction reversals.
 */
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
@RequiredArgsConstructor
public class AdminController {

    private final WalletService walletService;
    private final LedgerService ledgerService;
    private final UserService userService;

    @PostMapping("/cash-in")
    public ResponseEntity<ApiResponse<WalletTransactionResponse>> treasuryCashIn(
            @Valid @RequestBody AdminCashInRequest request) {
        WalletTransactionResponse response = ledgerService.adminCashInToTarget(request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Cash In completed successfully", response));
    }

    @PatchMapping("/users/role")
    public ResponseEntity<ApiResponse<UserProfileResponse>> updateUserRole(
            @AuthenticationPrincipal AppUserDetails principal,
            @Valid @RequestBody UpdateUserRoleRequest request) {
        UserProfileResponse updated = userService.updateUserRole(
                principal.getId(),
                request.getTarget(),
                request.getRole()
        );
        return ResponseEntity.ok(ApiResponse.ok("User role updated successfully", updated));
    }

    @PatchMapping("/wallets/{walletNumber}/freeze")
    public ResponseEntity<ApiResponse<WalletResponse>> freezeWallet(@PathVariable String walletNumber) {
        WalletResponse wallet = walletService.changeWalletStatus(walletNumber, WalletStatus.FROZEN);
        return ResponseEntity.ok(ApiResponse.ok("Wallet frozen successfully", wallet));
    }

    @PatchMapping("/wallets/{walletNumber}/unfreeze")
    public ResponseEntity<ApiResponse<WalletResponse>> unfreezeWallet(@PathVariable String walletNumber) {
        WalletResponse wallet = walletService.changeWalletStatus(walletNumber, WalletStatus.ACTIVE);
        return ResponseEntity.ok(ApiResponse.ok("Wallet unfrozen successfully", wallet));
    }

    @PostMapping("/transactions/{referenceId}/reverse")
    public ResponseEntity<ApiResponse<WalletTransactionResponse>> reverseTransaction(
            @PathVariable String referenceId) {
        WalletTransactionResponse reversal = ledgerService.reverseCompletedTransaction(referenceId);
        return ResponseEntity.ok(ApiResponse.ok("Transaction reversed successfully", reversal));
    }
}
