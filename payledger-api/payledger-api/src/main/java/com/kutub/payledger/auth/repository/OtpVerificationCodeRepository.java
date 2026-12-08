package com.kutub.payledger.auth.repository;

import com.kutub.payledger.auth.entity.OtpVerificationCode;
import com.kutub.payledger.auth.enums.OtpPurpose;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Optional;

public interface OtpVerificationCodeRepository extends JpaRepository<OtpVerificationCode, Long> {

    Optional<OtpVerificationCode> findTopByUserIdAndPurposeAndUsedAtIsNullOrderByCreatedAtDesc(
            Long userId,
            OtpPurpose purpose);

    Optional<OtpVerificationCode> findTopByUserIdAndPurposeOrderByCreatedAtDesc(
            Long userId,
            OtpPurpose purpose);

    @Modifying
    @Query("""
            UPDATE OtpVerificationCode c
            SET c.usedAt = :now
            WHERE c.user.id = :userId AND c.purpose = :purpose AND c.usedAt IS NULL
            """)
    int invalidateActiveOtpsForUser(
            @Param("userId") Long userId,
            @Param("purpose") OtpPurpose purpose,
            @Param("now") LocalDateTime now);
}
