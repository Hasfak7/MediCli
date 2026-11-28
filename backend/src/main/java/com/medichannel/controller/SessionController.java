package com.medichannel.controller;

import com.medichannel.dto.SessionDtos;
import com.medichannel.service.SessionService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/sessions")
public class SessionController {

    private final SessionService sessionService;

    public SessionController(SessionService sessionService) {
        this.sessionService = sessionService;
    }

    @GetMapping
    public ResponseEntity<List<SessionDtos.SessionResponse>> getUpcomingSessions() {
        return ResponseEntity.ok(sessionService.getUpcomingSessions());
    }

    @GetMapping("/{id}")
    public ResponseEntity<SessionDtos.SessionResponse> getSessionById(@PathVariable Long id) {
        return ResponseEntity.ok(sessionService.getSessionById(id));
    }

    @GetMapping("/doctor/{doctorId}")
    public ResponseEntity<List<SessionDtos.SessionResponse>> getDoctorSessions(@PathVariable Long doctorId) {
        return ResponseEntity.ok(sessionService.getDoctorSessions(doctorId));
    }

    @PostMapping
    @PreAuthorize("hasAnyRole('MANAGER', 'ADMIN')")
    public ResponseEntity<SessionDtos.SessionResponse> createSession(@Valid @RequestBody SessionDtos.CreateSessionRequest req) {
        return new ResponseEntity<>(sessionService.createSession(req), HttpStatus.CREATED);
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('MANAGER', 'ADMIN')")
    public ResponseEntity<SessionDtos.SessionResponse> updateSession(
            @PathVariable Long id,
            @Valid @RequestBody SessionDtos.CreateSessionRequest req) {
        return ResponseEntity.ok(sessionService.updateSession(id, req));
    }

    @PostMapping("/{id}/delay")
    @PreAuthorize("hasAnyRole('MANAGER', 'ADMIN', 'DOCTOR')")
    public ResponseEntity<SessionDtos.SessionResponse> delaySession(@PathVariable Long id, @Valid @RequestBody SessionDtos.DelaySessionRequest req) {
        return ResponseEntity.ok(sessionService.delaySession(id, req.delayMinutes()));
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasAnyRole('MANAGER', 'ADMIN')")
    public ResponseEntity<Void> cancelSession(
            Authentication auth,
            @PathVariable Long id,
            jakarta.servlet.http.HttpServletRequest request) {
        Long actorUserId = auth != null ? Long.parseLong(auth.getName()) : null;
        sessionService.cancelSession(id, actorUserId, request != null ? request.getRemoteAddr() : "127.0.0.1");
        return ResponseEntity.noContent().build();
    }
}

