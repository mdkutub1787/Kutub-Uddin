package com.kutub.payledger.notification.service;

import com.kutub.payledger.common.dto.PageResponse;
import com.kutub.payledger.common.exception.ResourceNotFoundException;
import com.kutub.payledger.notification.dto.NotificationResponse;
import com.kutub.payledger.notification.dto.UnreadCountResponse;
import com.kutub.payledger.notification.entity.AppNotification;
import com.kutub.payledger.notification.enums.NotificationType;
import com.kutub.payledger.notification.repository.AppNotificationRepository;
import com.kutub.payledger.user.entity.AppUser;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

/**
 * Records and manages in-app notifications for financial events.
 */
@Service
@RequiredArgsConstructor
public class NotificationService {

    private final AppNotificationRepository notificationRepository;

    @Transactional
    public void sendNotification(
            AppUser recipient,
            NotificationType type,
            String title,
            String message,
            String referenceId) {
        notificationRepository.save(AppNotification.builder()
                .user(recipient)
                .type(type)
                .title(title)
                .message(message)
                .referenceId(referenceId)
                .read(false)
                .build());
    }

    @Transactional(readOnly = true)
    public PageResponse<NotificationResponse> getNotificationsForUser(Long userId, Pageable pageable) {
        Page<NotificationResponse> page = notificationRepository
                .findByUserIdOrderByCreatedAtDesc(userId, pageable)
                .map(NotificationResponse::from);
        return PageResponse.from(page);
    }

    @Transactional(readOnly = true)
    public UnreadCountResponse getUnreadNotificationCount(Long userId) {
        return UnreadCountResponse.builder()
                .unreadCount(notificationRepository.countByUserIdAndReadFalse(userId))
                .build();
    }

    @Transactional
    public NotificationResponse markNotificationAsRead(Long userId, Long notificationId) {
        AppNotification notification = notificationRepository.findByIdAndUserId(notificationId, userId)
                .orElseThrow(() -> new ResourceNotFoundException("Notification not found"));
        if (!notification.isRead()) {
            notification.setRead(true);
            notification.setReadAt(LocalDateTime.now());
            notification = notificationRepository.save(notification);
        }
        return NotificationResponse.from(notification);
    }

    @Transactional
    public void markAllNotificationsAsRead(Long userId) {
        notificationRepository.markAllAsReadForUser(userId, LocalDateTime.now());
    }
}
