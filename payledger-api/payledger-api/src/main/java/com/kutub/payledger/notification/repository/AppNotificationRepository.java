package com.kutub.payledger.notification.repository;

import com.kutub.payledger.notification.entity.AppNotification;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Optional;

public interface AppNotificationRepository extends JpaRepository<AppNotification, Long> {

    Page<AppNotification> findByUserIdOrderByCreatedAtDesc(Long userId, Pageable pageable);

    Optional<AppNotification> findByIdAndUserId(Long id, Long userId);

    long countByUserIdAndReadFalse(Long userId);

    @Modifying
    @Query("""
            UPDATE AppNotification n
            SET n.read = true, n.readAt = :now
            WHERE n.user.id = :userId AND n.read = false
            """)
    int markAllAsReadForUser(@Param("userId") Long userId, @Param("now") LocalDateTime now);
}
