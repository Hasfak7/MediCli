package com.medichannel.controller;

import com.medichannel.dto.PatientDtos;
import com.medichannel.entity.PatientEntity;
import com.medichannel.entity.UserEntity;
import com.medichannel.exception.ApiException;
import com.medichannel.repository.PatientRepository;
import com.medichannel.repository.UserRepository;
import com.medichannel.service.AuditLogService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping({"/api/patient", "/api/customer"})
@PreAuthorize("hasAnyRole('CUSTOMER', 'ADMIN')")
public class PatientController {

    private final PatientRepository patientRepository;
    private final UserRepository userRepository;
    private final AuditLogService auditLogService;

    public PatientController(PatientRepository patientRepository,
                             UserRepository userRepository,
                             AuditLogService auditLogService) {
        this.patientRepository = patientRepository;
        this.userRepository = userRepository;
        this.auditLogService = auditLogService;
    }

    @GetMapping("/profile")
    public ResponseEntity<PatientDtos.PatientProfileResponse> getProfile(Authentication auth) {
        if (auth == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        Long userId = Long.parseLong(auth.getName());
        PatientEntity patient = patientRepository.findByUserId(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Patient profile not found for current user"));

        return ResponseEntity.ok(mapToResponse(patient));
    }

    @PutMapping("/profile")
    @Transactional
    public ResponseEntity<PatientDtos.PatientProfileResponse> updateProfile(
            Authentication auth,
            @Valid @RequestBody PatientDtos.UpdateProfileRequest req,
            HttpServletRequest request) {
        if (auth == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        Long userId = Long.parseLong(auth.getName());
        PatientEntity patient = patientRepository.findByUserId(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Patient profile not found for current user"));

        patient.setPhone(req.phone().trim());
        patient.setAddress(req.address().trim());
        PatientEntity saved = patientRepository.save(patient);

        UserEntity user = userRepository.findById(userId).orElse(null);
        String clientIp = extractClientIp(request);
        auditLogService.log(user, "CUSTOMER", "PATIENT_PROFILE_UPDATED", "Updated phone number and home address", clientIp);

        return ResponseEntity.ok(mapToResponse(saved));
    }

    private PatientDtos.PatientProfileResponse mapToResponse(PatientEntity p) {
        return new PatientDtos.PatientProfileResponse(
                p.getId(),
                p.getUser().getId(),
                p.getFullName(),
                p.getNic(),
                p.getDateOfBirth(),
                p.getGender(),
                p.getPhone(),
                p.getAddress(),
                p.getUser().getEmail()
        );
    }

    private String extractClientIp(HttpServletRequest request) {
        String xf = request.getHeader("X-Forwarded-For");
        if (xf != null && !xf.isBlank()) {
            return xf.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}

