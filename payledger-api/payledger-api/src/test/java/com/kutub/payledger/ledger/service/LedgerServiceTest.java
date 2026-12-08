package com.kutub.payledger.ledger.service;

import com.kutub.payledger.common.exception.BusinessException;
import com.kutub.payledger.ledger.dto.DepositRequest;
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
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.http.HttpStatus;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class LedgerServiceTest {

    @Mock
    private WalletRepository walletRepository;
    @Mock
    private WalletService walletService;
    @Mock
    private WalletTransactionRepository transactionRepository;
    @Mock
    private LedgerEntryRepository ledgerEntryRepository;
    @Mock
    private NotificationService notificationService;
    @Mock
    private ApplicationEventPublisher eventPublisher;

    @InjectMocks
    private LedgerService ledgerService;

    @Test
    void depositToWalletUpdatesBalanceAndRecordsCreditEntry() {
        Wallet wallet = buildWallet(1L, 10L, "PL100000000001", new BigDecimal("100.00"));
        DepositRequest request = new DepositRequest();
        request.setWalletNumber("PL100000000001");
        request.setAmount(new BigDecimal("50.00"));
        request.setIdempotencyKey("dep-1");
        request.setDescription("Cash in");

        when(transactionRepository.findByIdempotencyKey("dep-1")).thenReturn(Optional.empty());
        when(walletService.findAndVerifyWalletOwnership(10L, "PL100000000001")).thenReturn(wallet);
        when(walletRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(wallet));
        when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));
        when(transactionRepository.save(any(WalletTransaction.class))).thenAnswer(inv -> inv.getArgument(0));

        WalletTransactionResponse response = ledgerService.depositToWallet(10L, request);

        assertThat(wallet.getBalance()).isEqualByComparingTo("150.00");
        assertThat(response.getType()).isEqualTo(TransactionType.DEPOSIT);
        assertThat(response.getStatus()).isEqualTo(TransactionStatus.COMPLETED);

        ArgumentCaptor<LedgerEntry> entryCaptor = ArgumentCaptor.forClass(LedgerEntry.class);
        verify(ledgerEntryRepository).save(entryCaptor.capture());
        assertThat(entryCaptor.getValue().getEntryType()).isEqualTo(EntryType.CREDIT);
        assertThat(entryCaptor.getValue().getBalanceAfter()).isEqualByComparingTo("150.00");
    }

    @Test
    void withdrawWithInsufficientBalanceThrowsBusinessException() {
        Wallet wallet = buildWallet(1L, 10L, "PL100000000001", new BigDecimal("25.00"));
        WithdrawRequest request = new WithdrawRequest();
        request.setWalletNumber("PL100000000001");
        request.setAmount(new BigDecimal("50.00"));
        request.setIdempotencyKey("wd-1");

        when(transactionRepository.findByIdempotencyKey("wd-1")).thenReturn(Optional.empty());
        when(walletService.findAndVerifyWalletOwnership(10L, "PL100000000001")).thenReturn(wallet);
        when(walletRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(wallet));

        assertThatThrownBy(() -> ledgerService.withdrawFromWallet(10L, request))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("Insufficient");

        verify(walletRepository, never()).save(any());
        verify(ledgerEntryRepository, never()).save(any());
    }

    @Test
    void transferDebitsSourceCreditsDestinationAndRecordsTwoEntries() {
        Wallet source = buildWallet(2L, 10L, "PL100000000002", new BigDecimal("200.00"));
        Wallet dest = buildWallet(1L, 20L, "PL100000000001", new BigDecimal("50.00"));

        TransferRequest request = new TransferRequest();
        request.setFromWalletNumber("PL100000000002");
        request.setToWalletNumber("PL100000000001");
        request.setAmount(new BigDecimal("75.00"));
        request.setIdempotencyKey("tr-1");
        request.setDescription("P2P");

        when(transactionRepository.findByIdempotencyKey("tr-1")).thenReturn(Optional.empty());
        when(walletService.findAndVerifyWalletOwnership(10L, "PL100000000002")).thenReturn(source);
        when(walletService.resolveTargetWallet("PL100000000001", "BDT")).thenReturn(dest);
        when(walletRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(dest));
        when(walletRepository.findByIdForUpdate(2L)).thenReturn(Optional.of(source));
        when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));
        when(transactionRepository.save(any(WalletTransaction.class))).thenAnswer(inv -> inv.getArgument(0));

        WalletTransactionResponse response = ledgerService.transferBetweenWallets(10L, request);

        assertThat(source.getBalance()).isEqualByComparingTo("125.00");
        assertThat(dest.getBalance()).isEqualByComparingTo("125.00");
        assertThat(response.getType()).isEqualTo(TransactionType.TRANSFER);

        ArgumentCaptor<LedgerEntry> entryCaptor = ArgumentCaptor.forClass(LedgerEntry.class);
        verify(ledgerEntryRepository, times(2)).save(entryCaptor.capture());
        List<LedgerEntry> savedEntries = entryCaptor.getAllValues();
        assertThat(savedEntries).extracting(LedgerEntry::getEntryType)
                .containsExactly(EntryType.DEBIT, EntryType.CREDIT);
        verify(eventPublisher, times(2)).publishEvent(any(TransactionAlertEvent.class));
    }

    @Test
    void idempotencyKeyMismatchThrowsConflict() {
        Wallet wallet = buildWallet(1L, 10L, "PL100000000001", new BigDecimal("100.00"));
        WalletTransaction existing = WalletTransaction.builder()
                .referenceId("ref-1")
                .idempotencyKey("dup-key")
                .type(TransactionType.DEPOSIT)
                .status(TransactionStatus.COMPLETED)
                .amount(new BigDecimal("50.00"))
                .destinationWallet(wallet)
                .build();

        DepositRequest request = new DepositRequest();
        request.setWalletNumber("PL100000000001");
        request.setAmount(new BigDecimal("99.00"));
        request.setIdempotencyKey("dup-key");

        when(transactionRepository.findByIdempotencyKey("dup-key")).thenReturn(Optional.of(existing));

        assertThatThrownBy(() -> ledgerService.depositToWallet(10L, request))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    void reverseCompletedTransferCreatesCompensatingEntriesAndMarksOriginalReversed() {
        Wallet source = buildWallet(1L, 10L, "PL100000000001", new BigDecimal("125.00"));
        Wallet dest = buildWallet(2L, 20L, "PL100000000002", new BigDecimal("175.00"));
        WalletTransaction original = WalletTransaction.builder()
                .id(99L)
                .referenceId("ref-transfer-1")
                .idempotencyKey("tr-1")
                .type(TransactionType.TRANSFER)
                .status(TransactionStatus.COMPLETED)
                .amount(new BigDecimal("75.00"))
                .currency("BDT")
                .sourceWallet(source)
                .destinationWallet(dest)
                .build();

        when(transactionRepository.findByReferenceId("ref-transfer-1")).thenReturn(Optional.of(original));
        when(walletRepository.findByIdForUpdate(1L)).thenReturn(Optional.of(source));
        when(walletRepository.findByIdForUpdate(2L)).thenReturn(Optional.of(dest));
        when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));
        when(transactionRepository.save(any(WalletTransaction.class))).thenAnswer(inv -> inv.getArgument(0));

        WalletTransactionResponse reversal = ledgerService.reverseCompletedTransaction("ref-transfer-1");

        assertThat(original.getStatus()).isEqualTo(TransactionStatus.REVERSED);
        assertThat(source.getBalance()).isEqualByComparingTo("200.00");
        assertThat(dest.getBalance()).isEqualByComparingTo("100.00");
        assertThat(reversal.getType()).isEqualTo(TransactionType.REVERSAL);

        ArgumentCaptor<LedgerEntry> entryCaptor = ArgumentCaptor.forClass(LedgerEntry.class);
        verify(ledgerEntryRepository, times(2)).save(entryCaptor.capture());
        assertThat(entryCaptor.getAllValues()).extracting(LedgerEntry::getEntryType)
                .containsExactly(EntryType.DEBIT, EntryType.CREDIT);
    }

    @Test
    void calculateTransferQuoteReturnsBreakdown() {
        TransferQuoteResponse quote = ledgerService.calculateTransferQuote(new BigDecimal("1000.00"), "bdt");

        assertThat(quote.getCurrency()).isEqualTo("BDT");
        assertThat(quote.getTransferAmount()).isEqualByComparingTo("1000.00");
        assertThat(quote.getTotalDebitAmount()).isEqualByComparingTo("1000.00");
    }

    @Test
    void getTransactionReceiptIncludesOwnerNamesAndLedgerEntries() {
        Wallet source = buildWallet(1L, 10L, "PL100000000001", new BigDecimal("100.00"));
        Wallet dest = buildWallet(2L, 20L, "PL100000000002", new BigDecimal("200.00"));
        WalletTransaction tx = WalletTransaction.builder()
                .id(55L)
                .referenceId("ref-55")
                .idempotencyKey("tr-55")
                .type(TransactionType.TRANSFER)
                .status(TransactionStatus.COMPLETED)
                .amount(new BigDecimal("50.00"))
                .currency("BDT")
                .sourceWallet(source)
                .destinationWallet(dest)
                .build();
        LedgerEntry debit = LedgerEntry.builder()
                .id(1L)
                .transaction(tx)
                .wallet(source)
                .entryType(EntryType.DEBIT)
                .amount(new BigDecimal("50.00"))
                .balanceAfter(new BigDecimal("100.00"))
                .build();

        when(transactionRepository.findByReferenceId("ref-55")).thenReturn(Optional.of(tx));
        when(ledgerEntryRepository.findByTransactionId(55L)).thenReturn(List.of(debit));

        TransactionReceiptResponse receipt = ledgerService.getTransactionReceipt(10L, "ref-55");

        assertThat(receipt.getReferenceId()).isEqualTo("ref-55");
        assertThat(receipt.getSourceOwnerName()).isEqualTo("User");
        assertThat(receipt.getLedgerEntries()).hasSize(1);
    }

    private Wallet buildWallet(Long walletId, Long userId, String number, BigDecimal balance) {
        AppUser user = AppUser.builder().id(userId).email("u" + userId + "@test.com")
                .firstName("User").lastName("").passwordHash("x").build();
        return Wallet.builder()
                .id(walletId)
                .user(user)
                .walletNumber(number)
                .currency("BDT")
                .balance(balance)
                .status(WalletStatus.ACTIVE)
                .build();
    }
}
