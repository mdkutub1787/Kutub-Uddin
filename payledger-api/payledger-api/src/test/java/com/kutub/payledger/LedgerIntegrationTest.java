package com.kutub.payledger;

import com.kutub.payledger.admin.dto.AdminCashInRequest;
import com.kutub.payledger.ledger.dto.DepositRequest;
import com.kutub.payledger.ledger.dto.TransferRequest;
import com.kutub.payledger.ledger.dto.WalletTransactionResponse;
import com.kutub.payledger.ledger.dto.WithdrawRequest;
import com.kutub.payledger.ledger.service.LedgerService;
import com.kutub.payledger.user.dto.UserProfileResponse;
import com.kutub.payledger.user.entity.AppUser;
import com.kutub.payledger.user.enums.UserRole;
import com.kutub.payledger.user.repository.AppUserRepository;
import com.kutub.payledger.user.service.UserService;
import com.kutub.payledger.wallet.entity.Wallet;
import com.kutub.payledger.wallet.enums.WalletStatus;
import com.kutub.payledger.wallet.repository.WalletRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@Transactional
class LedgerIntegrationTest {

    @Autowired
    private LedgerService ledgerService;
    @Autowired
    private AppUserRepository appUserRepository;
    @Autowired
    private WalletRepository walletRepository;
    @Autowired
    private UserService userService;

    @Test
    void depositTransferAndWithdrawWorkEndToEndAgainstMySql() {
        long suffix = System.nanoTime() % 100_000_000L;
        AppUser sender = appUserRepository.save(AppUser.builder()
                .firstName("Sender")
                .lastName("One")
                .username("it_s_" + suffix)
                .email("it_s_" + suffix + "@example.com")
                .phone("019" + String.format("%08d", suffix))
                .passwordHash("hashed")
                .emailVerified(true)
                .build());

        long suffix2 = (System.nanoTime() + 17) % 100_000_000L;
        AppUser receiver = appUserRepository.save(AppUser.builder()
                .firstName("Receiver")
                .lastName("Two")
                .username("it_r_" + suffix2)
                .email("it_r_" + suffix2 + "@example.com")
                .phone("016" + String.format("%08d", suffix2))
                .passwordHash("hashed")
                .emailVerified(true)
                .build());

        Wallet senderWallet = walletRepository.save(Wallet.builder()
                .user(sender)
                .walletNumber(sender.getPhone())
                .currency("BDT")
                .balance(BigDecimal.ZERO)
                .status(WalletStatus.ACTIVE)
                .build());

        Wallet receiverWallet = walletRepository.save(Wallet.builder()
                .user(receiver)
                .walletNumber(receiver.getPhone())
                .currency("BDT")
                .balance(BigDecimal.ZERO)
                .status(WalletStatus.ACTIVE)
                .build());

        DepositRequest depositReq = new DepositRequest();
        depositReq.setWalletNumber(senderWallet.getWalletNumber());
        depositReq.setAmount(new BigDecimal("1000.00"));
        depositReq.setIdempotencyKey(UUID.randomUUID().toString());
        depositReq.setDescription("Cash In test");

        WalletTransactionResponse depRes = ledgerService.depositToWallet(sender.getId(), depositReq);
        assertThat(depRes.getAmount()).isEqualByComparingTo("1000.00");

        TransferRequest transferReq = new TransferRequest();
        transferReq.setFromWalletNumber(senderWallet.getWalletNumber());
        transferReq.setToWalletNumber(receiver.getPhone());
        transferReq.setAmount(new BigDecimal("400.00"));
        transferReq.setIdempotencyKey(UUID.randomUUID().toString());
        transferReq.setDescription("Send money test");

        WalletTransactionResponse txRes = ledgerService.transferBetweenWallets(sender.getId(), transferReq);
        assertThat(txRes.getDestinationWalletNumber()).isEqualTo(receiverWallet.getWalletNumber());
        assertThat(txRes.getReferenceId()).matches("^[A-Z0-9]{10}$");

        WithdrawRequest withdrawReq = new WithdrawRequest();
        withdrawReq.setWalletNumber(receiverWallet.getWalletNumber());
        withdrawReq.setAmount(new BigDecimal("150.00"));
        withdrawReq.setIdempotencyKey(UUID.randomUUID().toString());
        withdrawReq.setDescription("Cash Out test");

        WalletTransactionResponse wRes = ledgerService.withdrawFromWallet(receiver.getId(), withdrawReq);
        assertThat(wRes.getAmount()).isEqualByComparingTo("150.00");

        AdminCashInRequest adminCashIn = new AdminCashInRequest();
        adminCashIn.setTarget(receiver.getPhone());
        adminCashIn.setCurrency("BDT");
        adminCashIn.setAmount(new BigDecimal("250.00"));
        adminCashIn.setIdempotencyKey(UUID.randomUUID().toString());
        adminCashIn.setDescription("Admin treasury test");

        WalletTransactionResponse adminRes = ledgerService.adminCashInToTarget(adminCashIn);
        assertThat(adminRes.getDestinationWalletNumber()).isEqualTo(receiverWallet.getWalletNumber());
        assertThat(adminRes.getAmount()).isEqualByComparingTo("250.00");

        UserProfileResponse promoted = userService.updateUserRole(sender.getId(), receiver.getPhone(), UserRole.AGENT);
        assertThat(promoted.getRole()).isEqualTo(UserRole.AGENT);
    }
}
