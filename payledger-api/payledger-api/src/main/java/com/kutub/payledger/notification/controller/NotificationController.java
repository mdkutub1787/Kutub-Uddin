package com.kutub.payledger.notification.controller;

import com.kutub.payledger.common.dto.ApiResponse;
import com.kutub.payledger.common.dto.PageResponse;
import com.kutub.payledger.notification.dto.NotificationResponse;
import com.kutub.payledger.notification.dto.UnreadCountResponse;
import com.kutub.payledger.notification.service.NotificationService;
import com.kutub.payledger.security.AppUserDetails;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/notifications")
@RequiredArgsConstructor
public class NotificationController {

    private final NotificationService notificationService;

    @GetMapping
    public ResponseEntity<ApiResponse<PageResponse<NotificationResponse>>> getMyNotifications(
            @AuthenticationPrincipal AppUserDetails principal,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        PageRequest pageable = PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), 100));
        PageResponse<NotificationResponse> notifications =
                notificationService.getNotificationsForUser(principal.getId(), pageable);
        return ResponseEntity.ok(ApiResponse.ok("Notifications fetched", notifications));
    }

    @GetMapping("/unread-count")
    public ResponseEntity<ApiResponse<UnreadCountResponse>> getUnreadCount(
            @AuthenticationPrincipal AppUserDetails principal) {
        return ResponseEntity.ok(ApiResponse.ok(
                "Unread notification count fetched",
                notificationService.getUnreadNotificationCount(principal.getId())
        ));
    }

    @PatchMapping("/{notificationId}/read")
    public ResponseEntity<ApiResponse<NotificationResponse>> markAsRead(
            @AuthenticationPrincipal AppUserDetails principal,
            @PathVariable Long notificationId) {
        NotificationResponse updated = notificationService.markNotificationAsRead(principal.getId(), notificationId);
        return ResponseEntity.ok(ApiResponse.ok("Notification marked as read", updated));
    }

    @PatchMapping("/read-all")
    public ResponseEntity<ApiResponse<Void>> markAllAsRead(
            @AuthenticationPrincipal AppUserDetails principal) {
        notificationService.markAllNotificationsAsRead(principal.getId());
        return ResponseEntity.ok(ApiResponse.ok("All notifications marked as read", null));
    }
}
