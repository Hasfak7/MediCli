package com.medichannel.controller;

import com.medichannel.dto.ConsultationDtos;
import com.medichannel.service.ConsultationService;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/consultations")
public class ConsultationController {

    private final ConsultationService consultationService;

    public ConsultationController(ConsultationService consultationService) {
        this.consultationService = consultationService;
    }

    @PostMapping("/start/{appointmentId}")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ConsultationDtos.ConsultationResponse> startConsultation(
            Authentication auth,
            @PathVariable Long appointmentId,
            HttpServletRequest request) {
        Long doctorUserId = Long.parseLong(auth.getName());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(consultationService.startConsultation(appointmentId, doctorUserId, request.getRemoteAddr()));
    }

    @GetMapping("/{id}")
    public ResponseEntity<ConsultationDtos.ConsultationResponse> getConsultation(
            Authentication auth,
            @PathVariable Long id,
            HttpServletRequest request) {
        Long userId = Long.parseLong(auth.getName());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(consultationService.getConsultation(id, userId, request.getRemoteAddr()));
    }

    @GetMapping("/by-appointment/{appointmentId}")
    public ResponseEntity<ConsultationDtos.ConsultationResponse> getByAppointment(
            Authentication auth,
            @PathVariable Long appointmentId,
            HttpServletRequest request) {
        Long userId = Long.parseLong(auth.getName());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(consultationService.getByAppointmentId(appointmentId, userId, request.getRemoteAddr()));
    }

    @PostMapping("/{id}/end")
    @PreAuthorize("hasRole('DOCTOR')")
    public ResponseEntity<ConsultationDtos.ConsultationResponse> endConsultation(
            Authentication auth,
            @PathVariable Long id,
            @RequestBody ConsultationDtos.EndConsultationRequest req,
            HttpServletRequest request) {
        Long doctorUserId = Long.parseLong(auth.getName());
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(consultationService.endConsultation(id, doctorUserId, req, request.getRemoteAddr()));
    }
}

