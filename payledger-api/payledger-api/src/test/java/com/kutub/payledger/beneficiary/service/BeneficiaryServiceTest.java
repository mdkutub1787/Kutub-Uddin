package com.kutub.payledger.beneficiary.service;

import com.kutub.payledger.beneficiary.dto.BeneficiaryResponse;
import com.kutub.payledger.beneficiary.dto.CreateBeneficiaryRequest;
import com.kutub.payledger.beneficiary.entity.Beneficiary;
import com.kutub.payledger.beneficiary.repository.BeneficiaryRepository;
import com.kutub.payledger.common.exception.BusinessException;
import com.kutub.payledger.user.entity.AppUser;
import com.kutub.payledger.user.repository.AppUserRepository;
import com.kutub.payledger.wallet.entity.Wallet;
import com.kutub.payledger.wallet.service.WalletService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class BeneficiaryServiceTest {

    @Mock
    private BeneficiaryRepository beneficiaryRepository;
    @Mock
    private WalletService walletService;
    @Mock
    private AppUserRepository appUserRepository;

    @InjectMocks
    private BeneficiaryService beneficiaryService;

    @Test
    void addBeneficiarySavesRecipientNameFromTargetWalletOwner() {
        AppUser owner = AppUser.builder().id(1L).firstName("Kutub").lastName("Uddin").build();
        AppUser recipient = AppUser.builder().id(2L).firstName("Rahim").lastName("Ahmed").build();
        Wallet targetWallet = Wallet.builder().id(10L).user(recipient).walletNumber("01711000002").build();

        CreateBeneficiaryRequest request = new CreateBeneficiaryRequest();
        request.setWalletNumber("01711000002");
        request.setNickname("Rahim Brother");

        when(walletService.resolveTargetWallet("01711000002", "BDT")).thenReturn(targetWallet);
        when(beneficiaryRepository.existsByUserIdAndWalletNumber(1L, "01711000002")).thenReturn(false);
        when(appUserRepository.findById(1L)).thenReturn(Optional.of(owner));
        when(beneficiaryRepository.save(any(Beneficiary.class))).thenAnswer(inv -> {
            Beneficiary b = inv.getArgument(0);
            b.setId(5L);
            return b;
        });

        BeneficiaryResponse response = beneficiaryService.addBeneficiary(1L, request);

        assertThat(response.getRecipientName()).isEqualTo("Rahim Ahmed");
        assertThat(response.getWalletNumber()).isEqualTo("01711000002");
        assertThat(response.getNickname()).isEqualTo("Rahim Brother");
    }

    @Test
    void addBeneficiaryRejectsOwnWallet() {
        AppUser owner = AppUser.builder().id(1L).firstName("Kutub").lastName("Uddin").build();
        Wallet ownWallet = Wallet.builder().id(10L).user(owner).walletNumber("01811111111").build();

        CreateBeneficiaryRequest request = new CreateBeneficiaryRequest();
        request.setWalletNumber("01811111111");
        request.setNickname("Self");

        when(walletService.resolveTargetWallet("01811111111", "BDT")).thenReturn(ownWallet);

        assertThatThrownBy(() -> beneficiaryService.addBeneficiary(1L, request))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> assertThat(((BusinessException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));
    }
}
