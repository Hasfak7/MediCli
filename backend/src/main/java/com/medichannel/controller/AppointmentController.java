package com.medichannel.controller;

import com.medichannel.dto.AppointmentDtos;
import com.medichannel.service.AppointmentService;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentController {

    private final AppointmentService appointmentService;

    public AppointmentController(AppointmentService appointmentService) {
        this.appointmentService = appointmentService;
    }

    @PostMapping("/book")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<AppointmentDtos.AppointmentResponse> bookAppointment(
            Authentication auth,
            @Valid @RequestBody AppointmentDtos.BookAppointmentRequest req) {
        Long userId = Long.parseLong(auth.getName());
        return new ResponseEntity<>(appointmentService.bookAppointment(userId, req), HttpStatus.CREATED);
    }

    @GetMapping("/my")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<List<AppointmentDtos.AppointmentResponse>> getMyAppointments(Authentication auth) {
        Long userId = Long.parseLong(auth.getName());
        // Week 16 requirement: Correct Cache-Control headers (no-store for personal data)
        return ResponseEntity.ok()
                .cacheControl(CacheControl.noStore())
                .body(appointmentService.getPatientAppointments(userId));
    }

    @PostMapping("/{id}/cancel")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<Void> cancelAppointment(Authentication auth, @PathVariable Long id) {
        Long userId = Long.parseLong(auth.getName());
        appointmentService.cancelAppointment(id, userId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/session/{sessionId}")
    @PreAuthorize("hasAnyRole('DOCTOR', 'MANAGER', 'ADMIN')")
    public ResponseEntity<List<AppointmentDtos.AppointmentResponse>> getSessionAppointments(
            Authentication auth,
            @PathVariable Long sessionId) {
        Long userId = Long.parseLong(auth.getName());
        String role = auth.getAuthorities().stream().findFirst().map(a -> a.getAuthority().replace("ROLE_", "")).orElse("CUSTOMER");
        return ResponseEntity.ok(appointmentService.getSessionAppointments(sessionId, userId, role));
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('DOCTOR', 'MANAGER', 'ADMIN')")
    public ResponseEntity<AppointmentDtos.AppointmentResponse> updateStatus(
            @PathVariable Long id,
            @Valid @RequestBody AppointmentDtos.UpdateStatusRequest req) {
        return ResponseEntity.ok(appointmentService.updateAppointmentStatus(id, req.status()));
    }

    @PostMapping("/{id}/payment")
    @PreAuthorize("hasAnyRole('MANAGER', 'ADMIN')")
    public ResponseEntity<AppointmentDtos.AppointmentResponse> recordPayment(
            @PathVariable Long id,
            @Valid @RequestBody AppointmentDtos.RecordPaymentRequest req) {
        return ResponseEntity.ok(appointmentService.recordPayment(id, req.paymentMethod()));
    }

    @PostMapping("/walk-in")
    @PreAuthorize("hasAnyRole('MANAGER', 'ADMIN')")
    public ResponseEntity<AppointmentDtos.AppointmentResponse> bookWalkIn(
            @Valid @RequestBody AppointmentDtos.WalkInBookRequest req) {
        return new ResponseEntity<>(appointmentService.bookWalkIn(req), HttpStatus.CREATED);
    }
}

