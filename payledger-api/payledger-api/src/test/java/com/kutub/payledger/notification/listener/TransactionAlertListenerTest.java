package com.kutub.payledger.notification.listener;

import com.kutub.payledger.auth.service.EmailService;
import com.kutub.payledger.notification.enums.NotificationType;
import com.kutub.payledger.notification.event.TransactionAlertEvent;
import com.kutub.payledger.notification.service.SmsService;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;

import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.verify;

@ExtendWith(MockitoExtension.class)
class TransactionAlertListenerTest {

    @Mock
    private EmailService emailService;
    @Mock
    private SmsService smsService;

    @InjectMocks
    private TransactionAlertListener listener;

    @Test
    void onTransactionCommittedSendsBothEmailAndSmsAlerts() {
        TransactionAlertEvent event = new TransactionAlertEvent(
                "kutub@payledger.com",
                "Kutub Uddin",
                "01811111111",
                NotificationType.TRANSFER_RECEIVED,
                "Money Received",
                "Received 500.00 BDT from PL100000000001",
                "ref-123",
                "PL200000000002",
                new BigDecimal("500.00"),
                new BigDecimal("1500.00"),
                "BDT",
                LocalDateTime.now()
        );

        listener.onTransactionCommitted(event);

        verify(emailService).sendTransactionAlertEmail(event);
        verify(smsService).sendTransactionAlertSms(eq("01811111111"), contains("Bal: 1500.00 BDT"));
    }
}
