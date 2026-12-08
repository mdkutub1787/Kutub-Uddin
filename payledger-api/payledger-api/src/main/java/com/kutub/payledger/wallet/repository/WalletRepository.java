package com.kutub.payledger.wallet.repository;

import com.kutub.payledger.wallet.entity.Wallet;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface WalletRepository extends JpaRepository<Wallet, Long> {

    Optional<Wallet> findByWalletNumber(String walletNumber);

    List<Wallet> findByUserId(Long userId);

    Optional<Wallet> findByUserIdAndCurrency(Long userId, String currency);

    // Use explicit native SQL so MySQL 5.x/8.x and MariaDB 10.x avoid Hibernate's "FOR UPDATE OF <alias>" syntax.
    @Query(value = "SELECT * FROM wallets WHERE id = :id FOR UPDATE", nativeQuery = true)
    Optional<Wallet> findByIdForUpdate(@Param("id") Long id);
}
