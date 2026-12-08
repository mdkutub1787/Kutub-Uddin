package com.kutub.payledger.notification.listener;

import com.kutub.payledger.auth.service.EmailService;
import com.kutub.payledger.notification.event.TransactionAlertEvent;
import com.kutub.payledger.notification.service.SmsService;
import lombok.RequiredArgsConstructor;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionPhase;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Sends Email and SMS alerts asynchronously only after the database transaction commits.
 */
@Component
@RequiredArgsConstructor
public class TransactionAlertListener {

    private final EmailService emailService;
    private final SmsService smsService;

    @Async("alertTaskExecutor")
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT, fallbackExecution = true)
    public void onTransactionCommitted(TransactionAlertEvent event) {
        emailService.sendTransactionAlertEmail(event);

        String smsText = String.format(
                "PayLedger: %s. Bal: %s %s. Ref: %s",
                event.message(),
                event.balanceAfter(),
                event.currency(),
                event.referenceId()
        );
        smsService.sendTransactionAlertSms(event.recipientPhone(), smsText);
    }
}
