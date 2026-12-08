package com.kutub.payledger.notification.event;

import com.kutub.payledger.notification.enums.NotificationType;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Immutable snapshot published after a financial transaction commits,
 * used by async Email and SMS alert listeners without holding JPA entities.
 */
public record TransactionAlertEvent(
        String recipientEmail,
        String recipientName,
        String recipientPhone,
        NotificationType type,
        String title,
        String message,
        String referenceId,
        String walletNumber,
        BigDecimal amount,
        BigDecimal balanceAfter,
        String currency,
        LocalDateTime occurredAt
) {
}
