package com.medichannel.controller;

import com.medichannel.dto.AuthDtos;
import com.medichannel.entity.*;
import com.medichannel.exception.ApiException;
import com.medichannel.repository.*;
import com.medichannel.service.AuditLogService;
import com.medichannel.util.CryptoUtil;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final UserRepository userRepository;
    private final DoctorRepository doctorRepository;
    private final SpecialisationRepository specialisationRepository;
    private final AuditLogRepository auditLogRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditLogService auditLogService;
    private final com.medichannel.service.DoctorService doctorService;

    public AdminController(UserRepository userRepository,
                           DoctorRepository doctorRepository,
                           SpecialisationRepository specialisationRepository,
                           AuditLogRepository auditLogRepository,
                           PasswordEncoder passwordEncoder,
                           AuditLogService auditLogService,
                           com.medichannel.service.DoctorService doctorService) {
        this.userRepository = userRepository;
        this.doctorRepository = doctorRepository;
        this.specialisationRepository = specialisationRepository;
        this.auditLogRepository = auditLogRepository;
        this.passwordEncoder = passwordEncoder;
        this.auditLogService = auditLogService;
        this.doctorService = doctorService;
    }

    @GetMapping("/users")
    public ResponseEntity<List<Map<String, Object>>> getAllUsers() {
        var users = userRepository.findAll().stream().map(u -> Map.<String, Object>of(
                "id", u.getId(),
                "email", u.getEmail(),
                "role", u.getRole(),
                "status", u.getStatus(),
                "failedLoginAttempts", u.getFailedLoginAttempts(),
                "mustChangePassword", u.isMustChangePassword(),
                "createdAt", u.getCreatedAt()
        )).toList();
        return ResponseEntity.ok(users);
    }

    @PatchMapping("/users/{id}/status")
    public ResponseEntity<Map<String, Object>> toggleUserStatus(
            Authentication auth,
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            HttpServletRequest request) {
        Long adminId = Long.parseLong(auth.getName());
        if (adminId.equals(id)) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Admins cannot deactivate their own account");
        }

        UserEntity user = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        String newStatus = body.getOrDefault("status", "INACTIVE");
        user.setStatus(newStatus.toUpperCase());
        if ("ACTIVE".equalsIgnoreCase(newStatus)) {
            user.setFailedLoginAttempts(0);
            user.setLockUntil(null);
        }
        UserEntity saved = userRepository.save(user);

        UserEntity admin = userRepository.findById(adminId).orElse(null);
        auditLogService.log(admin, "ADMIN", "ACCOUNT_STATUS_CHANGE", "Changed status of user ID " + id + " to " + newStatus, request.getRemoteAddr());

        return ResponseEntity.ok(Map.of("id", saved.getId(), "status", saved.getStatus()));
    }

    @PostMapping("/users/{id}/reset-password")
    public ResponseEntity<Map<String, String>> resetStaffPassword(
            Authentication auth,
            @PathVariable Long id,
            @RequestBody Map<String, String> body,
            HttpServletRequest request) {
        UserEntity user = userRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        String tempPass = body.getOrDefault("temporaryPassword", "TempPassword123!");
        user.setPasswordHash(passwordEncoder.encode(tempPass));
        user.setMustChangePassword(true);
        user.setFailedLoginAttempts(0);
        user.setLockUntil(null);
        userRepository.save(user);

        Long adminId = Long.parseLong(auth.getName());
        UserEntity admin = userRepository.findById(adminId).orElse(null);
        auditLogService.log(admin, "ADMIN", "STAFF_PASSWORD_RESET", "Reset temporary password for user ID " + id, request.getRemoteAddr());

        return ResponseEntity.ok(Map.of("message", "Temporary password set successfully", "temporaryPassword", tempPass));
    }

    @PostMapping("/staff")
    @Transactional
    public ResponseEntity<?> createStaffAccount(
            Authentication auth,
            @Valid @RequestBody AuthDtos.StaffCreateRequest req,
            HttpServletRequest request) {
        String emailHash = CryptoUtil.hmacSha256Hex(req.email());
        if (userRepository.existsByEmailHash(emailHash)) {
            throw new ApiException(HttpStatus.CONFLICT, "Email is already registered");
        }

        UserEntity user = new UserEntity();
        user.setEmailHash(emailHash);
        user.setEmail(req.email());
        user.setPasswordHash(passwordEncoder.encode(req.temporaryPassword()));
        user.setRole(req.role().toUpperCase());
        user.setStatus("ACTIVE");
        user.setMustChangePassword(true);
        UserEntity savedUser = userRepository.save(user);

        if ("DOCTOR".equalsIgnoreCase(req.role())) {
            SpecialisationEntity spec = specialisationRepository.findById(req.specialisationId())
                    .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Specialisation not found"));

            DoctorEntity doc = new DoctorEntity();
            doc.setUser(savedUser);
            doc.setSpecialisation(spec);
            doc.setSlmcRegNumber(req.slmcRegNumber());
            doc.setFullName(req.fullName());
            doc.setQualifications(req.qualifications() != null ? req.qualifications() : "MBBS");
            doc.setFee(req.fee() != null ? BigDecimal.valueOf(req.fee()) : BigDecimal.valueOf(3000.00));
            doc.setBio(req.bio());
            doctorRepository.save(doc);
            doctorService.evictCaches();
        }

        Long adminId = Long.parseLong(auth.getName());
        UserEntity admin = userRepository.findById(adminId).orElse(null);
        auditLogService.log(admin, "ADMIN", "STAFF_ACCOUNT_CREATED", "Created " + req.role() + " account for " + req.email(), request.getRemoteAddr());

        return new ResponseEntity<>(Map.of("id", savedUser.getId(), "email", savedUser.getEmail(), "role", savedUser.getRole()), HttpStatus.CREATED);
    }

    @GetMapping("/audit-logs")
    public ResponseEntity<Page<AuditLogEntity>> getAuditLogs(
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size) {
        return ResponseEntity.ok(auditLogRepository.findAllByOrderByTimestampDesc(PageRequest.of(page, size)));
    }
}

