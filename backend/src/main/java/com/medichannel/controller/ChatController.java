package com.medichannel.controller;

import com.medichannel.dto.ChatDtos;
import com.medichannel.service.ChatService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/chat")
public class ChatController {

    private final ChatService chatService;

    public ChatController(ChatService chatService) {
        this.chatService = chatService;
    }

    @GetMapping("/{consultationId}")
    public ResponseEntity<List<ChatDtos.ChatMessageResponse>> getMessages(
            Authentication auth,
            @PathVariable Long consultationId) {
        Long userId = Long.parseLong(auth.getName());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(chatService.getMessages(consultationId, userId));
    }

    @PostMapping("/{consultationId}/send")
    public ResponseEntity<ChatDtos.ChatMessageResponse> sendMessage(
            Authentication auth,
            @PathVariable Long consultationId,
            @Valid @RequestBody ChatDtos.SendChatMessageRequest req) {
        Long senderUserId = Long.parseLong(auth.getName());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(chatService.sendMessage(consultationId, senderUserId, req.message()));
    }

    @PostMapping("/{consultationId}/typing")
    public ResponseEntity<Void> sendTyping(
            Authentication auth,
            @PathVariable Long consultationId,
            @RequestBody java.util.Map<String, Boolean> body) {
        Long userId = Long.parseLong(auth.getName());
        boolean isTyping = Boolean.TRUE.equals(body.get("isTyping"));
        chatService.broadcastTyping(consultationId, userId, isTyping);
        return ResponseEntity.ok().build();
    }
}

