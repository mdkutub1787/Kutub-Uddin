package com.kutub.payledger.beneficiary.controller;

import com.kutub.payledger.beneficiary.dto.BeneficiaryResponse;
import com.kutub.payledger.beneficiary.dto.CreateBeneficiaryRequest;
import com.kutub.payledger.beneficiary.dto.UpdateBeneficiaryRequest;
import com.kutub.payledger.beneficiary.service.BeneficiaryService;
import com.kutub.payledger.common.dto.ApiResponse;
import com.kutub.payledger.security.AppUserDetails;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/beneficiaries")
@RequiredArgsConstructor
public class BeneficiaryController {

    private final BeneficiaryService beneficiaryService;

    @GetMapping
    public ResponseEntity<ApiResponse<List<BeneficiaryResponse>>> getMyBeneficiaries(
            @AuthenticationPrincipal AppUserDetails principal) {
        List<BeneficiaryResponse> beneficiaries = beneficiaryService.getSavedBeneficiariesForUser(principal.getId());
        return ResponseEntity.ok(ApiResponse.ok("Beneficiaries fetched", beneficiaries));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<BeneficiaryResponse>> addBeneficiary(
            @AuthenticationPrincipal AppUserDetails principal,
            @Valid @RequestBody CreateBeneficiaryRequest request) {
        BeneficiaryResponse created = beneficiaryService.addBeneficiary(principal.getId(), request);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.ok("Beneficiary added successfully", created));
    }

    @PutMapping("/{beneficiaryId}")
    public ResponseEntity<ApiResponse<BeneficiaryResponse>> updateBeneficiaryNickname(
            @AuthenticationPrincipal AppUserDetails principal,
            @PathVariable Long beneficiaryId,
            @Valid @RequestBody UpdateBeneficiaryRequest request) {
        BeneficiaryResponse updated =
                beneficiaryService.updateBeneficiaryNickname(principal.getId(), beneficiaryId, request);
        return ResponseEntity.ok(ApiResponse.ok("Beneficiary updated successfully", updated));
    }

    @DeleteMapping("/{beneficiaryId}")
    public ResponseEntity<ApiResponse<Void>> removeBeneficiary(
            @AuthenticationPrincipal AppUserDetails principal,
            @PathVariable Long beneficiaryId) {
        beneficiaryService.removeBeneficiary(principal.getId(), beneficiaryId);
        return ResponseEntity.ok(ApiResponse.ok("Beneficiary removed successfully", null));
    }
}
