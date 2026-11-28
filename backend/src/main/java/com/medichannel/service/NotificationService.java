package com.medichannel.service;

import com.medichannel.entity.NotificationEntity;
import com.medichannel.entity.UserEntity;
import com.medichannel.repository.NotificationRepository;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;

@Service
public class NotificationService {

    private final NotificationRepository notificationRepository;
    private final SimpMessagingTemplate messagingTemplate;

    public NotificationService(NotificationRepository notificationRepository, SimpMessagingTemplate messagingTemplate) {
        this.notificationRepository = notificationRepository;
        this.messagingTemplate = messagingTemplate;
    }

    @Transactional
    public NotificationEntity sendNotification(UserEntity user, String title, String message, String type, Long appointmentId) {
        NotificationEntity notif = new NotificationEntity();
        notif.setUser(user);
        notif.setTitle(title);
        notif.setMessage(message);
        notif.setType(type);
        notif.setRelatedAppointmentId(appointmentId);
        notif.setCreatedAt(OffsetDateTime.now());
        notif.setRead(false);

        NotificationEntity saved = notificationRepository.save(notif);

        // Push real-time notification to user via WebSocket (RT-04)
        try {
            messagingTemplate.convertAndSend("/topic/notifications/" + user.getId(), saved);
        } catch (Exception ignored) {
        }

        return saved;
    }

    public List<NotificationEntity> getUserNotifications(Long userId) {
        return notificationRepository.findByUserIdOrderByCreatedAtDesc(userId);
    }

    @Transactional
    public void markAsRead(Long notificationId) {
        notificationRepository.findById(notificationId).ifPresent(n -> {
            n.setRead(true);
            notificationRepository.save(n);
        });
    }
}

