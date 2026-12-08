package com.kutub.payledger.ledger.repository;

import com.kutub.payledger.ledger.entity.WalletTransaction;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface WalletTransactionRepository extends JpaRepository<WalletTransaction, Long> {

    Optional<WalletTransaction> findByReferenceId(String referenceId);

    boolean existsByReferenceId(String referenceId);

    Optional<WalletTransaction> findByIdempotencyKey(String idempotencyKey);

    @Query("""
            SELECT t FROM WalletTransaction t
            WHERE t.sourceWallet.id = :walletId OR t.destinationWallet.id = :walletId
            ORDER BY t.createdAt DESC
            """)
    Page<WalletTransaction> findAllTransactionsForWallet(@Param("walletId") Long walletId, Pageable pageable);
}
