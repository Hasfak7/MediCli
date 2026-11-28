package com.medichannel.controller;

import com.medichannel.entity.AppointmentEntity;
import com.medichannel.entity.FeedbackEntity;
import com.medichannel.entity.PatientEntity;
import com.medichannel.exception.ApiException;
import com.medichannel.repository.AppointmentRepository;
import com.medichannel.repository.FeedbackRepository;
import com.medichannel.repository.PatientRepository;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/feedback")
public class FeedbackController {

    private final FeedbackRepository feedbackRepository;
    private final AppointmentRepository appointmentRepository;
    private final PatientRepository patientRepository;

    public FeedbackController(FeedbackRepository feedbackRepository,
                              AppointmentRepository appointmentRepository,
                              PatientRepository patientRepository) {
        this.feedbackRepository = feedbackRepository;
        this.appointmentRepository = appointmentRepository;
        this.patientRepository = patientRepository;
    }

    @GetMapping("/doctor/{doctorId}")
    public ResponseEntity<List<FeedbackEntity>> getDoctorFeedback(@PathVariable Long doctorId) {
        return ResponseEntity.ok(feedbackRepository.findByDoctorIdAndStatusOrderByCreatedAtDesc(doctorId, "APPROVED"));
    }

    @PostMapping("/submit")
    @PreAuthorize("hasRole('CUSTOMER')")
    public ResponseEntity<FeedbackEntity> submitFeedback(
            Authentication auth,
            @RequestBody Map<String, Object> body) {
        Long userId = Long.parseLong(auth.getName());
        PatientEntity patient = patientRepository.findByUserId(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Patient not found"));

        Long appointmentId = Long.parseLong(body.get("appointmentId").toString());
        AppointmentEntity appointment = appointmentRepository.findById(appointmentId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Appointment not found"));

        if (!appointment.getPatient().getId().equals(patient.getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Can only give feedback for your own appointment");
        }

        if (!"COMPLETED".equalsIgnoreCase(appointment.getStatus())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Feedback can only be given after consultation is COMPLETED");
        }

        if (feedbackRepository.findByAppointmentId(appointmentId).isPresent()) {
            throw new ApiException(HttpStatus.CONFLICT, "Feedback has already been submitted for this appointment");
        }

        int rating = Integer.parseInt(body.get("rating").toString());
        String comment = body.getOrDefault("comment", "").toString();

        FeedbackEntity f = new FeedbackEntity();
        f.setAppointment(appointment);
        f.setPatient(patient);
        f.setDoctor(appointment.getSession().getDoctor());
        f.setRating(rating);
        f.setComment(comment);
        f.setStatus("APPROVED");

        return new ResponseEntity<>(feedbackRepository.save(f), HttpStatus.CREATED);
    }

    @PatchMapping("/{id}/status")
    @PreAuthorize("hasAnyRole('MANAGER', 'ADMIN')")
    public ResponseEntity<FeedbackEntity> updateFeedbackStatus(@PathVariable Long id, @RequestBody Map<String, String> body) {
        FeedbackEntity f = feedbackRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Feedback not found"));
        f.setStatus(body.getOrDefault("status", "APPROVED").toUpperCase());
        return ResponseEntity.ok(feedbackRepository.save(f));
    }

    @GetMapping("/all")
    @PreAuthorize("hasAnyRole('MANAGER', 'ADMIN')")
    public ResponseEntity<List<Map<String, Object>>> getAllFeedback() {
        var list = feedbackRepository.findAll().stream().map(f -> Map.<String, Object>of(
                "id", f.getId(),
                "appointmentId", f.getAppointment() != null ? f.getAppointment().getId() : null,
                "doctorId", f.getDoctor() != null ? f.getDoctor().getId() : null,
                "doctorName", f.getDoctor() != null ? f.getDoctor().getFullName() : "Unknown Doctor",
                "patientName", f.getPatient() != null ? f.getPatient().getFullName() : "Anonymous",
                "rating", f.getRating(),
                "comment", f.getComment(),
                "status", f.getStatus(),
                "createdAt", f.getCreatedAt()
        )).toList();
        return ResponseEntity.ok(list);
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasAnyRole('MANAGER', 'ADMIN')")
    public ResponseEntity<Void> deleteFeedback(@PathVariable Long id) {
        if (!feedbackRepository.existsById(id)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Feedback not found with id: " + id);
        }
        feedbackRepository.deleteById(id);
        return ResponseEntity.noContent().build();
    }
}

