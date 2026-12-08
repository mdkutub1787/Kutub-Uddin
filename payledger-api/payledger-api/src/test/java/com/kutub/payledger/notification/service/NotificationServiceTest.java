package com.kutub.payledger.notification.service;

import com.kutub.payledger.notification.dto.NotificationResponse;
import com.kutub.payledger.notification.entity.AppNotification;
import com.kutub.payledger.notification.enums.NotificationType;
import com.kutub.payledger.notification.repository.AppNotificationRepository;
import com.kutub.payledger.user.entity.AppUser;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class NotificationServiceTest {

    @Mock
    private AppNotificationRepository notificationRepository;

    @InjectMocks
    private NotificationService notificationService;

    @Test
    void markNotificationAsReadSetsFlagAndTimestamp() {
        AppUser user = AppUser.builder().id(1L).build();
        AppNotification notification = AppNotification.builder()
                .id(7L)
                .user(user)
                .type(NotificationType.DEPOSIT_COMPLETED)
                .title("Deposit Successful")
                .message("Deposited 500 BDT")
                .read(false)
                .build();

        when(notificationRepository.findByIdAndUserId(7L, 1L)).thenReturn(Optional.of(notification));
        when(notificationRepository.save(any(AppNotification.class))).thenAnswer(inv -> inv.getArgument(0));

        NotificationResponse response = notificationService.markNotificationAsRead(1L, 7L);

        assertThat(response.isRead()).isTrue();
        assertThat(response.getReadAt()).isNotNull();
    }
}
