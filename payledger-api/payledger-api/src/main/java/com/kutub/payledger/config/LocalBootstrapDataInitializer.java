package com.kutub.payledger.config;

import com.kutub.payledger.ledger.dto.DepositRequest;
import com.kutub.payledger.ledger.service.LedgerService;
import com.kutub.payledger.user.entity.AppUser;
import com.kutub.payledger.user.enums.UserRole;
import com.kutub.payledger.user.enums.UserStatus;
import com.kutub.payledger.user.repository.AppUserRepository;
import com.kutub.payledger.wallet.entity.Wallet;
import com.kutub.payledger.wallet.service.WalletService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;

/**
 * Seeds default local ADMIN and AGENT accounts on startup when absent so role-based Cash In works immediately.
 */
@Slf4j
@Component
@Profile("local")
@ConditionalOnProperty(name = "app.bootstrap.local-accounts.enabled", havingValue = "true", matchIfMissing = true)
@RequiredArgsConstructor
public class LocalBootstrapDataInitializer implements CommandLineRunner {

    private final AppUserRepository appUserRepository;
    private final PasswordEncoder passwordEncoder;
    private final WalletService walletService;
    private final LedgerService ledgerService;

    @Override
    public void run(String... args) {
        if (!appUserRepository.existsByRole(UserRole.ADMIN)) {
            seedAccount(
                    "System",
                    "Admin",
                    "admin",
                    "admin@payledger.local",
                    "01900000000",
                    "Admin1234",
                    UserRole.ADMIN,
                    BigDecimal.ZERO,
                    null
            );
            log.info("[BOOTSTRAP] Created local ADMIN account: admin@payledger.local / Admin1234 (01900000000)");
        }

        if (!appUserRepository.existsByRole(UserRole.AGENT)) {
            seedAccount(
                    "PayLedger",
                    "Agent",
                    "agent1",
                    "agent@payledger.local",
                    "01911111111",
                    "Agent1234",
                    UserRole.AGENT,
                    new BigDecimal("50000.00"),
                    "BOOTSTRAP-AGENT-FLOAT-01911111111"
            );
            log.info("[BOOTSTRAP] Created local AGENT account: agent@payledger.local / Agent1234 (01911111111, Float: 50000 BDT)");
        }
    }

    private void seedAccount(
            String firstName,
            String lastName,
            String username,
            String email,
            String phone,
            String rawPassword,
            UserRole role,
            BigDecimal initialFloat,
            String floatIdempotencyKey) {
        if (appUserRepository.existsByEmail(email)
                || appUserRepository.existsByUsername(username)
                || appUserRepository.existsByPhone(phone)) {
            return;
        }

        AppUser user = appUserRepository.save(AppUser.builder()
                .firstName(firstName)
                .lastName(lastName)
                .username(username)
                .email(email)
                .phone(phone)
                .passwordHash(passwordEncoder.encode(rawPassword))
                .role(role)
                .status(UserStatus.ACTIVE)
                .emailVerified(true)
                .build());

        Wallet wallet = walletService.createDefaultWallet(user);
        if (initialFloat.compareTo(BigDecimal.ZERO) > 0 && floatIdempotencyKey != null) {
            DepositRequest floatDeposit = new DepositRequest();
            floatDeposit.setWalletNumber(wallet.getWalletNumber());
            floatDeposit.setAmount(initialFloat);
            floatDeposit.setIdempotencyKey(floatIdempotencyKey);
            floatDeposit.setDescription("Initial Agent Float");
            ledgerService.depositToWallet(user.getId(), floatDeposit);
        }
    }
}
