package com.kutub.payledger.ledger.service;

import com.kutub.payledger.admin.dto.AdminCashInRequest;
import com.kutub.payledger.common.dto.PageResponse;
import com.kutub.payledger.common.exception.BusinessException;
import com.kutub.payledger.common.exception.ResourceNotFoundException;
import com.kutub.payledger.ledger.dto.DepositRequest;
import com.kutub.payledger.ledger.dto.LedgerEntryResponse;
import com.kutub.payledger.ledger.dto.TransactionReceiptResponse;
import com.kutub.payledger.ledger.dto.TransferQuoteResponse;
import com.kutub.payledger.ledger.dto.TransferRequest;
import com.kutub.payledger.ledger.dto.WalletTransactionResponse;
import com.kutub.payledger.ledger.dto.WithdrawRequest;
import com.kutub.payledger.ledger.entity.LedgerEntry;
import com.kutub.payledger.ledger.entity.WalletTransaction;
import com.kutub.payledger.ledger.enums.EntryType;
import com.kutub.payledger.ledger.enums.TransactionStatus;
import com.kutub.payledger.ledger.enums.TransactionType;
import com.kutub.payledger.ledger.repository.LedgerEntryRepository;
import com.kutub.payledger.ledger.repository.WalletTransactionRepository;
import com.kutub.payledger.notification.enums.NotificationType;
import com.kutub.payledger.notification.event.TransactionAlertEvent;
import com.kutub.payledger.notification.service.NotificationService;
import com.kutub.payledger.user.entity.AppUser;
import com.kutub.payledger.wallet.entity.Wallet;
import com.kutub.payledger.wallet.enums.WalletStatus;
import com.kutub.payledger.wallet.repository.WalletRepository;
import com.kutub.payledger.wallet.service.WalletService;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Locale;
import java.util.Objects;
import java.util.Optional;

/**
 * Core financial transaction processor with idempotency, deadlock-free locking,
 * immutable double-entry ledger recording, digital receipts, and notifications.
 */
@Service
@RequiredArgsConstructor
public class LedgerService {

    private static final String TRX_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private static final int TRX_LENGTH = 10;
    private static final SecureRandom TRX_RANDOM = new SecureRandom();

    private final WalletRepository walletRepository;
    private final WalletService walletService;
    private final WalletTransactionRepository transactionRepository;
    private final LedgerEntryRepository ledgerEntryRepository;
    private final NotificationService notificationService;
    private final ApplicationEventPublisher eventPublisher;

    @Value("${app.transfer.fee-rate-percent:0.00}")
    private BigDecimal transferFeeRatePercent = BigDecimal.ZERO;

    @Transactional
    public WalletTransactionResponse depositToWallet(Long userId, DepositRequest request) {
        return processSingleWalletTransaction(
                userId,
                request.getWalletNumber(),
                request.getAmount(),
                request.getIdempotencyKey(),
                request.getDescription(),
                TransactionType.DEPOSIT
        );
    }

    @Transactional
    public WalletTransactionResponse adminCashInToTarget(AdminCashInRequest request) {
        String currency = request.getCurrency() != null && !request.getCurrency().isBlank()
                ? request.getCurrency().trim().toUpperCase(Locale.ROOT)
                : "BDT";
        Wallet targetWallet = walletService.resolveTargetWallet(request.getTarget(), currency);
        String note = request.getDescription() != null && !request.getDescription().isBlank()
                ? request.getDescription().trim()
                : "System Treasury Cash In";

        return processSingleWalletTransaction(
                targetWallet.getUser().getId(),
                targetWallet.getWalletNumber(),
                request.getAmount(),
                request.getIdempotencyKey(),
                note,
                TransactionType.DEPOSIT
        );
    }

    @Transactional
    public WalletTransactionResponse withdrawFromWallet(Long userId, WithdrawRequest request) {
        return processSingleWalletTransaction(
                userId,
                request.getWalletNumber(),
                request.getAmount(),
                request.getIdempotencyKey(),
                request.getDescription(),
                TransactionType.WITHDRAWAL
        );
    }

    @Transactional
    public WalletTransactionResponse transferBetweenWallets(Long userId, TransferRequest request) {
        if (request.getFromWalletNumber().equals(request.getToWalletNumber())) {
            throw new BusinessException("Source and destination wallets must be different", HttpStatus.BAD_REQUEST);
        }

        Optional<WalletTransactionResponse> existing = findMatchingIdempotentTransaction(
                request.getIdempotencyKey(),
                TransactionType.TRANSFER,
                request.getAmount(),
                request.getFromWalletNumber(),
                request.getToWalletNumber()
        );
        if (existing.isPresent()) {
            return existing.get();
        }

        Wallet sourceRef = walletService.findAndVerifyWalletOwnership(userId, request.getFromWalletNumber());
        Wallet destRef = walletService.resolveTargetWallet(request.getToWalletNumber(), sourceRef.getCurrency());
        if (sourceRef.getId().equals(destRef.getId())) {
            throw new BusinessException("Source and destination wallets must be different", HttpStatus.BAD_REQUEST);
        }

        // Acquire row locks in ascending wallet ID order to prevent bidirectional transfer deadlocks.
        Long firstLockId = Math.min(sourceRef.getId(), destRef.getId());
        Long secondLockId = Math.max(sourceRef.getId(), destRef.getId());
        Wallet firstLocked = lockWalletForUpdate(firstLockId);
        Wallet secondLocked = lockWalletForUpdate(secondLockId);

        Wallet sourceWallet = firstLocked.getId().equals(sourceRef.getId()) ? firstLocked : secondLocked;
        Wallet destWallet = firstLocked.getId().equals(destRef.getId()) ? firstLocked : secondLocked;

        ensureWalletIsActive(sourceWallet);
        ensureWalletIsActive(destWallet);

        if (!sourceWallet.getCurrency().equals(destWallet.getCurrency())) {
            throw new BusinessException("Cross-currency transfers are not supported", HttpStatus.BAD_REQUEST);
        }
        ensureSufficientWalletBalance(sourceWallet, request.getAmount());

        sourceWallet.setBalance(sourceWallet.getBalance().subtract(request.getAmount()));
        destWallet.setBalance(destWallet.getBalance().add(request.getAmount()));
        walletRepository.save(sourceWallet);
        walletRepository.save(destWallet);

        WalletTransaction transaction = transactionRepository.save(WalletTransaction.builder()
                .referenceId(generateTransactionId())
                .idempotencyKey(request.getIdempotencyKey())
                .type(TransactionType.TRANSFER)
                .status(TransactionStatus.COMPLETED)
                .amount(request.getAmount())
                .currency(sourceWallet.getCurrency())
                .sourceWallet(sourceWallet)
                .destinationWallet(destWallet)
                .description(request.getDescription())
                .build());

        appendLedgerEntry(transaction, sourceWallet, EntryType.DEBIT, request.getAmount());
        appendLedgerEntry(transaction, destWallet, EntryType.CREDIT, request.getAmount());

        notifyWalletOwner(
                sourceWallet,
                NotificationType.TRANSFER_SENT,
                "Transfer Sent",
                "Sent " + request.getAmount() + " " + sourceWallet.getCurrency()
                        + " to " + destWallet.getWalletNumber(),
                transaction,
                request.getAmount()
        );
        notifyWalletOwner(
                destWallet,
                NotificationType.TRANSFER_RECEIVED,
                "Money Received",
                "Received " + request.getAmount() + " " + destWallet.getCurrency()
                        + " from " + sourceWallet.getWalletNumber(),
                transaction,
                request.getAmount()
        );

        return WalletTransactionResponse.from(transaction);
    }

    @Transactional
    public WalletTransactionResponse reverseCompletedTransaction(String referenceId) {
        WalletTransaction original = transactionRepository.findByReferenceId(referenceId)
                .orElseThrow(() -> new ResourceNotFoundException("Transaction not found: " + referenceId));

        if (original.getType() == TransactionType.REVERSAL) {
            throw new BusinessException("Cannot reverse a reversal transaction", HttpStatus.BAD_REQUEST);
        }
        if (original.getStatus() != TransactionStatus.COMPLETED) {
            throw new BusinessException(
                    "Only COMPLETED transactions can be reversed (current status: " + original.getStatus() + ")",
                    HttpStatus.CONFLICT
            );
        }

        Wallet sourceRef = original.getSourceWallet();
        Wallet destRef = original.getDestinationWallet();
        Wallet lockedSource = null;
        Wallet lockedDest = null;

        if (sourceRef != null && destRef != null) {
            Long firstId = Math.min(sourceRef.getId(), destRef.getId());
            Long secondId = Math.max(sourceRef.getId(), destRef.getId());
            Wallet firstLocked = lockWalletForUpdate(firstId);
            Wallet secondLocked = lockWalletForUpdate(secondId);
            lockedSource = firstLocked.getId().equals(sourceRef.getId()) ? firstLocked : secondLocked;
            lockedDest = firstLocked.getId().equals(destRef.getId()) ? firstLocked : secondLocked;
        } else if (sourceRef != null) {
            lockedSource = lockWalletForUpdate(sourceRef.getId());
        } else if (destRef != null) {
            lockedDest = lockWalletForUpdate(destRef.getId());
        }

        BigDecimal amount = original.getAmount();
        if (lockedDest != null) {
            ensureSufficientWalletBalance(lockedDest, amount);
            lockedDest.setBalance(lockedDest.getBalance().subtract(amount));
            walletRepository.save(lockedDest);
        }
        if (lockedSource != null) {
            lockedSource.setBalance(lockedSource.getBalance().add(amount));
            walletRepository.save(lockedSource);
        }

        original.setStatus(TransactionStatus.REVERSED);
        transactionRepository.save(original);

        WalletTransaction reversal = transactionRepository.save(WalletTransaction.builder()
                .referenceId(generateTransactionId())
                .idempotencyKey("REV-" + original.getReferenceId())
                .type(TransactionType.REVERSAL)
                .status(TransactionStatus.COMPLETED)
                .amount(amount)
                .currency(original.getCurrency())
                .sourceWallet(lockedDest)
                .destinationWallet(lockedSource)
                .description("Reversal of " + original.getReferenceId())
                .build());

        if (lockedDest != null) {
            appendLedgerEntry(reversal, lockedDest, EntryType.DEBIT, amount);
            notifyWalletOwner(
                    lockedDest,
                    NotificationType.TRANSACTION_REVERSED,
                    "Transaction Reversed",
                    "Transaction " + original.getReferenceId() + " (" + amount + " " + original.getCurrency() + ") was reversed.",
                    reversal,
                    amount
            );
        }
        if (lockedSource != null) {
            appendLedgerEntry(reversal, lockedSource, EntryType.CREDIT, amount);
            notifyWalletOwner(
                    lockedSource,
                    NotificationType.TRANSACTION_REVERSED,
                    "Transaction Reversed",
                    "Transaction " + original.getReferenceId() + " (" + amount + " " + original.getCurrency() + ") was credited back.",
                    reversal,
                    amount
            );
        }

        return WalletTransactionResponse.from(reversal);
    }

    public TransferQuoteResponse calculateTransferQuote(BigDecimal amount, String currency) {
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessException("Amount must be greater than zero", HttpStatus.BAD_REQUEST);
        }
        String normalizedCurrency = currency != null ? currency.trim().toUpperCase(Locale.ROOT) : "BDT";
        BigDecimal rate = transferFeeRatePercent != null ? transferFeeRatePercent : BigDecimal.ZERO;
        BigDecimal fee = amount.multiply(rate)
                .divide(new BigDecimal("100"), 4, RoundingMode.HALF_UP);
        return TransferQuoteResponse.builder()
                .currency(normalizedCurrency)
                .transferAmount(amount)
                .feeRatePercent(rate)
                .feeAmount(fee)
                .totalDebitAmount(amount.add(fee))
                .recipientReceivesAmount(amount)
                .build();
    }

    @Transactional(readOnly = true)
    public PageResponse<WalletTransactionResponse> getTransactionHistoryForWallet(
            Long userId,
            String walletNumber,
            Pageable pageable) {
        Wallet wallet = walletService.findAndVerifyWalletOwnership(userId, walletNumber);
        Page<WalletTransactionResponse> page = transactionRepository
                .findAllTransactionsForWallet(wallet.getId(), pageable)
                .map(WalletTransactionResponse::from);
        return PageResponse.from(page);
    }

    @Transactional(readOnly = true)
    public PageResponse<LedgerEntryResponse> getLedgerStatementForWallet(
            Long userId,
            String walletNumber,
            Pageable pageable) {
        Wallet wallet = walletService.findAndVerifyWalletOwnership(userId, walletNumber);
        Page<LedgerEntryResponse> page = ledgerEntryRepository
                .findByWalletIdOrderByCreatedAtDesc(wallet.getId(), pageable)
                .map(LedgerEntryResponse::from);
        return PageResponse.from(page);
    }

    @Transactional(readOnly = true)
    public WalletTransactionResponse getTransactionDetailsByReferenceId(Long userId, String referenceId) {
        WalletTransaction transaction = findOwnedTransaction(userId, referenceId);
        return WalletTransactionResponse.from(transaction);
    }

    @Transactional(readOnly = true)
    public TransactionReceiptResponse getTransactionReceipt(Long userId, String referenceId) {
        WalletTransaction transaction = findOwnedTransaction(userId, referenceId);
        List<LedgerEntryResponse> entries = ledgerEntryRepository.findByTransactionId(transaction.getId())
                .stream()
                .map(LedgerEntryResponse::from)
                .toList();

        Wallet source = transaction.getSourceWallet();
        Wallet dest = transaction.getDestinationWallet();
        return TransactionReceiptResponse.builder()
                .referenceId(transaction.getReferenceId())
                .type(transaction.getType())
                .status(transaction.getStatus())
                .amount(transaction.getAmount())
                .currency(transaction.getCurrency())
                .sourceWalletNumber(source != null ? source.getWalletNumber() : null)
                .sourceOwnerName(source != null ? source.getUser().getFullName() : null)
                .destinationWalletNumber(dest != null ? dest.getWalletNumber() : null)
                .destinationOwnerName(dest != null ? dest.getUser().getFullName() : null)
                .description(transaction.getDescription())
                .transactionTimestamp(transaction.getCreatedAt())
                .ledgerEntries(entries)
                .build();
    }

    private WalletTransaction findOwnedTransaction(Long userId, String referenceId) {
        WalletTransaction transaction = transactionRepository.findByReferenceId(referenceId)
                .orElseThrow(() -> new ResourceNotFoundException("Transaction not found: " + referenceId));

        boolean ownsSource = transaction.getSourceWallet() != null
                && transaction.getSourceWallet().getUser().getId().equals(userId);
        boolean ownsDest = transaction.getDestinationWallet() != null
                && transaction.getDestinationWallet().getUser().getId().equals(userId);
        if (!ownsSource && !ownsDest) {
            throw new BusinessException("You do not have access to this transaction", HttpStatus.FORBIDDEN);
        }
        return transaction;
    }

    private WalletTransactionResponse processSingleWalletTransaction(
            Long userId,
            String walletNumber,
            BigDecimal amount,
            String idempotencyKey,
            String description,
            TransactionType type) {
        boolean isDeposit = type == TransactionType.DEPOSIT;
        Optional<WalletTransactionResponse> existing = findMatchingIdempotentTransaction(
                idempotencyKey,
                type,
                amount,
                isDeposit ? null : walletNumber,
                isDeposit ? walletNumber : null
        );
        if (existing.isPresent()) {
            return existing.get();
        }

        Wallet ownedWallet = walletService.findAndVerifyWalletOwnership(userId, walletNumber);
        Wallet lockedWallet = lockWalletForUpdate(ownedWallet.getId());
        ensureWalletIsActive(lockedWallet);

        if (!isDeposit) {
            ensureSufficientWalletBalance(lockedWallet, amount);
            lockedWallet.setBalance(lockedWallet.getBalance().subtract(amount));
        } else {
            lockedWallet.setBalance(lockedWallet.getBalance().add(amount));
        }
        walletRepository.save(lockedWallet);

        WalletTransaction transaction = transactionRepository.save(WalletTransaction.builder()
                .referenceId(generateTransactionId())
                .idempotencyKey(idempotencyKey)
                .type(type)
                .status(TransactionStatus.COMPLETED)
                .amount(amount)
                .currency(lockedWallet.getCurrency())
                .sourceWallet(isDeposit ? null : lockedWallet)
                .destinationWallet(isDeposit ? lockedWallet : null)
                .description(description)
                .build());

        EntryType entryType = isDeposit ? EntryType.CREDIT : EntryType.DEBIT;
        appendLedgerEntry(transaction, lockedWallet, entryType, amount);

        NotificationType notificationType = isDeposit
                ? NotificationType.DEPOSIT_COMPLETED
                : NotificationType.WITHDRAWAL_COMPLETED;
        String title = isDeposit ? "Deposit Successful" : "Withdrawal Successful";
        String verb = isDeposit ? "Deposited " : "Withdrew ";
        notifyWalletOwner(
                lockedWallet,
                notificationType,
                title,
                verb + amount + " " + lockedWallet.getCurrency() + " (" + lockedWallet.getWalletNumber() + ")",
                transaction,
                amount
        );

        return WalletTransactionResponse.from(transaction);
    }

    private void notifyWalletOwner(
            Wallet wallet,
            NotificationType type,
            String title,
            String message,
            WalletTransaction transaction,
            BigDecimal amount) {
        AppUser owner = wallet.getUser();
        notificationService.sendNotification(owner, type, title, message, transaction.getReferenceId());
        eventPublisher.publishEvent(new TransactionAlertEvent(
                owner.getEmail(),
                owner.getFullName(),
                owner.getPhone(),
                type,
                title,
                message,
                transaction.getReferenceId(),
                wallet.getWalletNumber(),
                amount,
                wallet.getBalance(),
                wallet.getCurrency(),
                transaction.getCreatedAt() != null ? transaction.getCreatedAt() : LocalDateTime.now()
        ));
    }

    private Optional<WalletTransactionResponse> findMatchingIdempotentTransaction(
            String idempotencyKey,
            TransactionType expectedType,
            BigDecimal expectedAmount,
            String expectedSourceNumber,
            String expectedDestNumber) {
        Optional<WalletTransaction> existingOpt = transactionRepository.findByIdempotencyKey(idempotencyKey);
        if (existingOpt.isEmpty()) {
            return Optional.empty();
        }

        WalletTransaction existing = existingOpt.get();
        String existingSource = existing.getSourceWallet() != null
                ? existing.getSourceWallet().getWalletNumber()
                : null;
        String existingDest = existing.getDestinationWallet() != null
                ? existing.getDestinationWallet().getWalletNumber()
                : null;

        boolean matchesDest = Objects.equals(existingDest, expectedDestNumber);
        if (!matchesDest && expectedDestNumber != null && existing.getDestinationWallet() != null) {
            AppUser destOwner = existing.getDestinationWallet().getUser();
            matchesDest = expectedDestNumber.trim().equals(destOwner.getPhone())
                    || expectedDestNumber.trim().equalsIgnoreCase(destOwner.getUsername());
        }

        boolean matchesPayload = existing.getType() == expectedType
                && existing.getAmount().compareTo(expectedAmount) == 0
                && Objects.equals(existingSource, expectedSourceNumber)
                && matchesDest;

        if (!matchesPayload) {
            throw new BusinessException(
                    "Idempotency key has already been used for a different transaction",
                    HttpStatus.CONFLICT
            );
        }
        return Optional.of(WalletTransactionResponse.from(existing));
    }

    private Wallet lockWalletForUpdate(Long walletId) {
        return walletRepository.findByIdForUpdate(walletId)
                .orElseThrow(() -> new ResourceNotFoundException("Wallet not found: " + walletId));
    }

    private void ensureWalletIsActive(Wallet wallet) {
        if (wallet.getStatus() != WalletStatus.ACTIVE) {
            throw new BusinessException(
                    "Wallet " + wallet.getWalletNumber() + " is not active",
                    HttpStatus.BAD_REQUEST
            );
        }
    }

    private void ensureSufficientWalletBalance(Wallet wallet, BigDecimal requiredAmount) {
        if (wallet.getBalance().compareTo(requiredAmount) < 0) {
            throw new BusinessException("Insufficient wallet balance", HttpStatus.UNPROCESSABLE_CONTENT);
        }
    }

    private String generateTransactionId() {
        for (int attempt = 0; attempt < 10; attempt++) {
            StringBuilder sb = new StringBuilder(TRX_LENGTH);
            for (int i = 0; i < TRX_LENGTH; i++) {
                sb.append(TRX_ALPHABET.charAt(TRX_RANDOM.nextInt(TRX_ALPHABET.length())));
            }
            String candidate = sb.toString();
            if (!transactionRepository.existsByReferenceId(candidate)) {
                return candidate;
            }
        }
        throw new IllegalStateException("Unable to generate unique transaction ID");
    }

    private void appendLedgerEntry(
            WalletTransaction transaction,
            Wallet wallet,
            EntryType entryType,
            BigDecimal amount) {
        ledgerEntryRepository.save(LedgerEntry.builder()
                .transaction(transaction)
                .wallet(wallet)
                .entryType(entryType)
                .amount(amount)
                .balanceAfter(wallet.getBalance())
                .build());
    }
}
