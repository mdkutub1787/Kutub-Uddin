package com.kutub.payledger.wallet.service;

import com.kutub.payledger.common.exception.BusinessException;
import com.kutub.payledger.user.entity.AppUser;
import com.kutub.payledger.user.repository.AppUserRepository;
import com.kutub.payledger.wallet.dto.CreateWalletRequest;
import com.kutub.payledger.wallet.dto.WalletLookupResponse;
import com.kutub.payledger.wallet.dto.WalletResponse;
import com.kutub.payledger.wallet.entity.Wallet;
import com.kutub.payledger.wallet.enums.WalletStatus;
import com.kutub.payledger.wallet.repository.WalletRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WalletServiceTest {

    @Mock
    private WalletRepository walletRepository;
    @Mock
    private AppUserRepository appUserRepository;

    @InjectMocks
    private WalletService walletService;

    @Test
    void createDefaultWalletUsesUserPhoneNumber() {
        AppUser user = AppUser.builder()
                .id(1L)
                .firstName("Kutub")
                .lastName("Uddin")
                .phone("01811111111")
                .build();

        when(walletRepository.findByWalletNumber("01811111111")).thenReturn(Optional.empty());
        when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));

        Wallet wallet = walletService.createDefaultWallet(user);

        assertThat(wallet.getWalletNumber()).isEqualTo("01811111111");
        assertThat(wallet.getCurrency()).isEqualTo("BDT");
    }

    @Test
    void openCurrencyWalletAppendsCurrencySuffixToPhone() {
        AppUser user = AppUser.builder()
                .id(1L)
                .firstName("Kutub")
                .lastName("Uddin")
                .phone("01811111111")
                .build();
        CreateWalletRequest request = new CreateWalletRequest();
        request.setCurrency("USD");

        when(walletRepository.findByUserIdAndCurrency(1L, "USD")).thenReturn(Optional.empty());
        when(appUserRepository.findById(1L)).thenReturn(Optional.of(user));
        when(walletRepository.findByWalletNumber("01811111111-USD")).thenReturn(Optional.empty());
        when(walletRepository.save(any(Wallet.class))).thenAnswer(inv -> inv.getArgument(0));

        WalletResponse response = walletService.openCurrencyWallet(1L, request);

        assertThat(response.getWalletNumber()).isEqualTo("01811111111-USD");
        assertThat(response.getCurrency()).isEqualTo("USD");
    }

    @Test
    void resolveTargetWalletFindsByUsernameWhenNotExactWalletNumber() {
        AppUser recipient = AppUser.builder().id(2L).username("rahim").phone("01711000002").build();
        Wallet recipientWallet = Wallet.builder().id(9L).user(recipient).walletNumber("01711000002").currency("BDT").build();

        when(walletRepository.findByWalletNumber("rahim")).thenReturn(Optional.empty());
        when(appUserRepository.findByPhoneOrUsername("rahim", "rahim")).thenReturn(Optional.of(recipient));
        when(walletRepository.findByUserIdAndCurrency(2L, "BDT")).thenReturn(Optional.of(recipientWallet));

        Wallet resolved = walletService.resolveTargetWallet("rahim", "BDT");

        assertThat(resolved.getWalletNumber()).isEqualTo("01711000002");
    }

    @Test
    void lookupRecipientWalletReturnsOwnerInfoAndRejectsSelfLookup() {
        AppUser sender = AppUser.builder().id(1L).firstName("Kutub").lastName("Uddin").phone("01811111111").build();
        Wallet senderWallet = Wallet.builder().id(5L).user(sender).walletNumber("01811111111").currency("BDT").status(WalletStatus.ACTIVE).build();

        AppUser recipient = AppUser.builder().id(2L).firstName("Rahim").lastName("Ahmed").username("rahim").phone("01711000002").build();
        Wallet recipientWallet = Wallet.builder().id(9L).user(recipient).walletNumber("01711000002").currency("BDT").status(WalletStatus.ACTIVE).build();

        when(walletRepository.findByWalletNumber("01711000002")).thenReturn(Optional.of(recipientWallet));
        when(walletRepository.findByWalletNumber("01811111111")).thenReturn(Optional.of(senderWallet));

        WalletLookupResponse result = walletService.lookupRecipientWallet(1L, "01711000002", "BDT");
        assertThat(result.getOwnerName()).isEqualTo("Rahim Ahmed");
        assertThat(result.getWalletNumber()).isEqualTo("01711000002");

        assertThatThrownBy(() -> walletService.lookupRecipientWallet(1L, "01811111111", "BDT"))
                .isInstanceOf(BusinessException.class)
                .hasMessageContaining("Cannot transfer to your own wallet");
    }
}
