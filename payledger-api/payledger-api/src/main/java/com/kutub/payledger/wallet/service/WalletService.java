package com.kutub.payledger.wallet.service;

import com.kutub.payledger.common.exception.BusinessException;
import com.kutub.payledger.common.exception.ResourceNotFoundException;
import com.kutub.payledger.user.entity.AppUser;
import com.kutub.payledger.user.repository.AppUserRepository;
import com.kutub.payledger.wallet.dto.CreateWalletRequest;
import com.kutub.payledger.wallet.dto.WalletLookupResponse;
import com.kutub.payledger.wallet.dto.WalletResponse;
import com.kutub.payledger.wallet.entity.Wallet;
import com.kutub.payledger.wallet.enums.WalletStatus;
import com.kutub.payledger.wallet.repository.WalletRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.security.SecureRandom;
import java.util.List;
import java.util.Locale;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class WalletService {

    private static final String DEFAULT_CURRENCY = "BDT";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final WalletRepository walletRepository;
    private final AppUserRepository appUserRepository;

    @Transactional
    public Wallet createDefaultWallet(AppUser user) {
        String walletNumber = resolveWalletNumberForNewWallet(user, DEFAULT_CURRENCY);
        return saveNewWallet(user, walletNumber, DEFAULT_CURRENCY);
    }

    @Transactional
    public WalletResponse openCurrencyWallet(Long userId, CreateWalletRequest request) {
        String currency = request.getCurrency().trim().toUpperCase(Locale.ROOT);
        if (walletRepository.findByUserIdAndCurrency(userId, currency).isPresent()) {
            throw new BusinessException(
                    "Wallet for currency " + currency + " already exists",
                    HttpStatus.CONFLICT
            );
        }
        AppUser user = appUserRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        String walletNumber = resolveWalletNumberForNewWallet(user, currency);
        return WalletResponse.from(saveNewWallet(user, walletNumber, currency));
    }

    @Transactional(readOnly = true)
    public List<WalletResponse> getWalletsForUser(Long userId) {
        return walletRepository.findByUserId(userId).stream()
                .map(WalletResponse::from)
                .toList();
    }

    @Transactional(readOnly = true)
    public WalletResponse getWalletDetailsForOwner(Long userId, String walletNumber) {
        Wallet wallet = findAndVerifyWalletOwnership(userId, walletNumber);
        return WalletResponse.from(wallet);
    }

    /**
     * Looks up a recipient wallet by phone number, username, or wallet number for transfer preview.
     */
    @Transactional(readOnly = true)
    public WalletLookupResponse lookupRecipientWallet(Long requesterUserId, String target, String currency) {
        if (target == null || target.trim().isEmpty()) {
            throw new BusinessException("Recipient phone, username, or wallet number is required", HttpStatus.BAD_REQUEST);
        }
        Wallet wallet = resolveTargetWallet(target, currency);
        if (wallet.getUser().getId().equals(requesterUserId)) {
            throw new BusinessException("Cannot transfer to your own wallet", HttpStatus.BAD_REQUEST);
        }
        if (wallet.getStatus() != WalletStatus.ACTIVE) {
            throw new BusinessException(
                    "Recipient wallet is not active (status: " + wallet.getStatus() + ")",
                    HttpStatus.CONFLICT
            );
        }
        return WalletLookupResponse.from(wallet);
    }

    @Transactional
    public WalletResponse changeWalletStatus(String walletNumber, WalletStatus targetStatus) {
        Wallet wallet = walletRepository.findByWalletNumber(walletNumber)
                .orElseThrow(() -> new ResourceNotFoundException("Wallet not found: " + walletNumber));
        if (wallet.getStatus() == WalletStatus.CLOSED) {
            throw new BusinessException("Closed wallets cannot be modified", HttpStatus.BAD_REQUEST);
        }
        wallet.setStatus(targetStatus);
        return WalletResponse.from(walletRepository.save(wallet));
    }

    /**
     * Resolves a recipient wallet by exact wallet number, phone number, or username.
     */
    @Transactional(readOnly = true)
    public Wallet resolveTargetWallet(String walletOrPhoneOrUsername, String currency) {
        String trimmed = walletOrPhoneOrUsername.trim();
        Optional<Wallet> byNumber = walletRepository.findByWalletNumber(trimmed);
        if (byNumber.isPresent()
                && (currency == null || byNumber.get().getCurrency().equalsIgnoreCase(currency.trim()))) {
            return byNumber.get();
        }

        String normalized = trimmed.toLowerCase(Locale.ROOT);
        AppUser targetUser = appUserRepository.findByPhoneOrUsername(trimmed, normalized)
                .orElseThrow(() -> new ResourceNotFoundException("Target wallet not found: " + trimmed));

        String targetCurrency = currency != null ? currency.trim().toUpperCase(Locale.ROOT) : DEFAULT_CURRENCY;
        return walletRepository.findByUserIdAndCurrency(targetUser.getId(), targetCurrency)
                .orElseThrow(() -> new ResourceNotFoundException(
                        "Target user has no " + targetCurrency + " wallet: " + trimmed));
    }

    /**
     * Loads a wallet by number and verifies ownership by the authenticated user.
     */
    @Transactional(readOnly = true)
    public Wallet findAndVerifyWalletOwnership(Long userId, String walletNumber) {
        Wallet wallet = walletRepository.findByWalletNumber(walletNumber.trim())
                .orElseThrow(() -> new ResourceNotFoundException("Wallet not found: " + walletNumber));
        if (!wallet.getUser().getId().equals(userId)) {
            throw new BusinessException("You do not own wallet: " + walletNumber, HttpStatus.FORBIDDEN);
        }
        return wallet;
    }

    private Wallet saveNewWallet(AppUser user, String walletNumber, String currency) {
        Wallet wallet = Wallet.builder()
                .user(user)
                .walletNumber(walletNumber)
                .currency(currency)
                .balance(BigDecimal.ZERO)
                .status(WalletStatus.ACTIVE)
                .build();
        return walletRepository.save(wallet);
    }

    private String resolveWalletNumberForNewWallet(AppUser user, String currency) {
        String phone = user.getPhone() != null ? user.getPhone().trim() : "";
        if (!phone.isEmpty()) {
            String candidate = DEFAULT_CURRENCY.equals(currency) ? phone : phone + "-" + currency;
            if (candidate.length() <= 32 && walletRepository.findByWalletNumber(candidate).isEmpty()) {
                return candidate;
            }
        }
        return generateFallbackWalletNumber();
    }

    private String generateFallbackWalletNumber() {
        for (int attempt = 0; attempt < 5; attempt++) {
            long digits = 100_000_000_000L + (Math.abs(RANDOM.nextLong()) % 900_000_000_000L);
            String candidate = "PL" + digits;
            if (walletRepository.findByWalletNumber(candidate).isEmpty()) {
                return candidate;
            }
        }
        throw new IllegalStateException("Unable to generate a unique wallet number");
    }
}
