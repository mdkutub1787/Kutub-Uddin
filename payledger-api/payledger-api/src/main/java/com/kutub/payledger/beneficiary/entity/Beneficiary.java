package com.kutub.payledger.beneficiary.entity;

import com.kutub.payledger.common.entity.BaseAuditedEntity;
import com.kutub.payledger.user.entity.AppUser;
import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/**
 * Saved transfer recipient wallet belonging to a user.
 */
@Entity
@Table(name = "beneficiaries")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Beneficiary extends BaseAuditedEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false)
    private AppUser user;

    @Column(name = "wallet_number", nullable = false, length = 32)
    private String walletNumber;

    @Column(name = "nickname", nullable = false, length = 80)
    private String nickname;

    @Column(name = "recipient_name", nullable = false, length = 120)
    private String recipientName;
}
