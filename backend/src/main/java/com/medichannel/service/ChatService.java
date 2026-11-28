package com.medichannel.service;

import com.medichannel.dto.ChatDtos;
import com.medichannel.entity.ChatMessageEntity;
import com.medichannel.entity.ConsultationEntity;
import com.medichannel.entity.UserEntity;
import com.medichannel.exception.ApiException;
import com.medichannel.repository.ChatMessageRepository;
import com.medichannel.repository.ConsultationRepository;
import com.medichannel.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.OffsetDateTime;
import java.util.List;

@Service
public class ChatService {

    private final ChatMessageRepository chatMessageRepository;
    private final ConsultationRepository consultationRepository;
    private final UserRepository userRepository;
    private final SimpMessagingTemplate messagingTemplate;

    public ChatService(ChatMessageRepository chatMessageRepository,
                       ConsultationRepository consultationRepository,
                       UserRepository userRepository,
                       SimpMessagingTemplate messagingTemplate) {
        this.chatMessageRepository = chatMessageRepository;
        this.consultationRepository = consultationRepository;
        this.userRepository = userRepository;
        this.messagingTemplate = messagingTemplate;
    }

    @Transactional(readOnly = true)
    public List<ChatDtos.ChatMessageResponse> getMessages(Long consultationId, Long requestingUserId) {
        ConsultationEntity c = consultationRepository.findById(consultationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Consultation not found"));

        validateAccess(c, requestingUserId);

        return chatMessageRepository.findByConsultationIdOrderBySentAtAsc(consultationId).stream()
                .map(this::mapToResponse)
                .toList();
    }

    @Transactional
    public ChatDtos.ChatMessageResponse sendMessage(Long consultationId, Long senderUserId, String messageText) {
        ConsultationEntity c = consultationRepository.findById(consultationId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Consultation not found"));

        validateAccess(c, senderUserId);

        // BR-09: Consultation chat becomes read-only when consultation ends
        if ("COMPLETED".equalsIgnoreCase(c.getStatus())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "This consultation has ended and chat is now closed / read-only");
        }

        if (messageText == null || messageText.trim().isEmpty()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Message text cannot be empty");
        }

        if (messageText.length() > 1000) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Message length exceeds maximum allowed 1000 characters");
        }

        UserEntity sender = userRepository.findById(senderUserId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Sender user not found"));

        ChatMessageEntity msg = new ChatMessageEntity();
        msg.setConsultation(c);
        msg.setSender(sender);
        msg.setMessage(messageText.trim());
        msg.setSentAt(OffsetDateTime.now());

        ChatMessageEntity saved = chatMessageRepository.save(msg);
        ChatDtos.ChatMessageResponse response = mapToResponse(saved);

        // Broadcast to real-time STOMP topic for this consultation (RT-03)
        try {
            messagingTemplate.convertAndSend("/topic/consultation/" + consultationId, response);
        } catch (Exception ignored) {}

        return response;
    }

    public void broadcastTyping(Long consultationId, Long userId, boolean isTyping) {
        ConsultationEntity c = consultationRepository.findById(consultationId).orElse(null);
        if (c == null) return;
        validateAccess(c, userId);
        String role = (c.getDoctor() != null && c.getDoctor().getUser() != null && c.getDoctor().getUser().getId().equals(userId)) ? "DOCTOR" : "CUSTOMER";
        try {
            messagingTemplate.convertAndSend("/topic/consultation/" + consultationId + "/typing", (Object) java.util.Map.of(
                    "userId", userId,
                    "role", role,
                    "isTyping", isTyping
            ));
        } catch (Exception ignored) {}
    }

    private void validateAccess(ConsultationEntity c, Long userId) {
        Long doctorUserId = (c.getDoctor() != null && c.getDoctor().getUser() != null) ? c.getDoctor().getUser().getId() : null;
        Long patientUserId = (c.getPatient() != null && c.getPatient().getUser() != null) ? c.getPatient().getUser().getId() : null;
        boolean isDoctor = userId != null && userId.equals(doctorUserId);
        boolean isPatient = userId != null && userId.equals(patientUserId);
        if (!isDoctor && !isPatient) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Privacy Rule: Only the patient and the treating doctor are admitted to this consultation chat room");
        }
    }

    private ChatDtos.ChatMessageResponse mapToResponse(ChatMessageEntity m) {
        return new ChatDtos.ChatMessageResponse(
                m.getId(),
                m.getConsultation().getId(),
                m.getSender().getId(),
                m.getSender().getRole(),
                m.getMessage(),
                m.getSentAt()
        );
    }
}

