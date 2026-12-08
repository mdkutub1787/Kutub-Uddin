package com.kutub.payledger.beneficiary.service;

import com.kutub.payledger.beneficiary.dto.BeneficiaryResponse;
import com.kutub.payledger.beneficiary.dto.CreateBeneficiaryRequest;
import com.kutub.payledger.beneficiary.dto.UpdateBeneficiaryRequest;
import com.kutub.payledger.beneficiary.entity.Beneficiary;
import com.kutub.payledger.beneficiary.repository.BeneficiaryRepository;
import com.kutub.payledger.common.exception.BusinessException;
import com.kutub.payledger.common.exception.ResourceNotFoundException;
import com.kutub.payledger.user.entity.AppUser;
import com.kutub.payledger.user.repository.AppUserRepository;
import com.kutub.payledger.wallet.entity.Wallet;
import com.kutub.payledger.wallet.service.WalletService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Manages saved transfer recipients for fast P2P payments.
 */
@Service
@RequiredArgsConstructor
public class BeneficiaryService {

    private final BeneficiaryRepository beneficiaryRepository;
    private final WalletService walletService;
    private final AppUserRepository appUserRepository;

    @Transactional(readOnly = true)
    public List<BeneficiaryResponse> getSavedBeneficiariesForUser(Long userId) {
        return beneficiaryRepository.findByUserIdOrderByCreatedAtDesc(userId).stream()
                .map(BeneficiaryResponse::from)
                .toList();
    }

    @Transactional
    public BeneficiaryResponse addBeneficiary(Long userId, CreateBeneficiaryRequest request) {
        Wallet targetWallet = walletService.resolveTargetWallet(request.getWalletNumber(), "BDT");
        String resolvedWalletNumber = targetWallet.getWalletNumber();

        if (targetWallet.getUser().getId().equals(userId)) {
            throw new BusinessException("Cannot add your own wallet as a beneficiary", HttpStatus.BAD_REQUEST);
        }
        if (beneficiaryRepository.existsByUserIdAndWalletNumber(userId, resolvedWalletNumber)) {
            throw new BusinessException(
                    "Beneficiary already exists for wallet: " + resolvedWalletNumber,
                    HttpStatus.CONFLICT
            );
        }

        AppUser owner = appUserRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        Beneficiary saved = beneficiaryRepository.save(Beneficiary.builder()
                .user(owner)
                .walletNumber(resolvedWalletNumber)
                .nickname(request.getNickname().trim())
                .recipientName(targetWallet.getUser().getFullName())
                .build());
        return BeneficiaryResponse.from(saved);
    }

    @Transactional
    public BeneficiaryResponse updateBeneficiaryNickname(
            Long userId,
            Long beneficiaryId,
            UpdateBeneficiaryRequest request) {
        Beneficiary beneficiary = findOwnedBeneficiary(userId, beneficiaryId);
        beneficiary.setNickname(request.getNickname().trim());
        return BeneficiaryResponse.from(beneficiaryRepository.save(beneficiary));
    }

    @Transactional
    public void removeBeneficiary(Long userId, Long beneficiaryId) {
        Beneficiary beneficiary = findOwnedBeneficiary(userId, beneficiaryId);
        beneficiaryRepository.delete(beneficiary);
    }

    private Beneficiary findOwnedBeneficiary(Long userId, Long beneficiaryId) {
        return beneficiaryRepository.findByIdAndUserId(beneficiaryId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Beneficiary not found"));
    }
}
