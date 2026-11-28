package com.medichannel.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.time.OffsetDateTime;

public class ChatDtos {

    public record SendChatMessageRequest(
            @NotBlank
            @Size(max = 1000, message = "Chat message must not exceed 1000 characters")
            String message
    ) {}

    public record ChatMessageResponse(
            Long id,
            Long consultationId,
            Long senderId,
            String senderRole,
            String message,
            OffsetDateTime sentAt
    ) {}
}

