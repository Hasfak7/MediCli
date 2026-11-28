package com.medichannel.service;

import com.medichannel.dto.AuthDtos;
import com.medichannel.entity.DoctorEntity;
import com.medichannel.entity.PatientEntity;
import com.medichannel.entity.UserEntity;
import com.medichannel.exception.ApiException;
import com.medichannel.repository.DoctorRepository;
import com.medichannel.repository.PatientRepository;
import com.medichannel.repository.SpecialisationRepository;
import com.medichannel.repository.UserRepository;
import com.medichannel.security.JwtTokenProvider;
import com.medichannel.util.CryptoUtil;
import jakarta.annotation.PostConstruct;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.OffsetDateTime;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;
    private final SpecialisationRepository specialisationRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;
    private final AuditLogService auditLogService;

    @Value("${medichannel.admin.bootstrap-email:admin@medichannel.lk}")
    private String bootstrapEmail;

    @Value("${medichannel.admin.bootstrap-password:Password123!}")
    private String bootstrapPassword;

    public AuthService(UserRepository userRepository,
                       PatientRepository patientRepository,
                       DoctorRepository doctorRepository,
                       SpecialisationRepository specialisationRepository,
                       PasswordEncoder passwordEncoder,
                       JwtTokenProvider tokenProvider,
                       AuditLogService auditLogService) {
        this.userRepository = userRepository;
        this.patientRepository = patientRepository;
        this.doctorRepository = doctorRepository;
        this.specialisationRepository = specialisationRepository;
        this.passwordEncoder = passwordEncoder;
        this.tokenProvider = tokenProvider;
        this.auditLogService = auditLogService;
    }

    @PostConstruct
    @Transactional
    public void bootstrapFirstAdmin() {
        String emailHash = CryptoUtil.hmacSha256Hex(bootstrapEmail);
        if (!userRepository.existsByEmailHash(emailHash)) {
            UserEntity admin = new UserEntity();
            admin.setEmailHash(emailHash);
            admin.setEmail(bootstrapEmail);
            admin.setPasswordHash(passwordEncoder.encode(bootstrapPassword));
            admin.setRole("ADMIN");
            admin.setStatus("ACTIVE");
            admin.setMustChangePassword(false);
            userRepository.save(admin);
            auditLogService.log(admin, "ADMIN", "BOOTSTRAP_ADMIN", "First admin created at startup", "127.0.0.1");
        }
    }

    @Transactional
    public AuthDtos.AuthResponse registerPatient(AuthDtos.RegisterPatientRequest req, String ip) {
        String emailHash = CryptoUtil.hmacSha256Hex(req.email());
        if (userRepository.existsByEmailHash(emailHash)) {
            throw new ApiException(HttpStatus.CONFLICT, "Email is already registered");
        }

        String nicHash = CryptoUtil.hmacSha256Hex(req.nic());
        if (patientRepository.existsByNicHash(nicHash)) {
            throw new ApiException(HttpStatus.CONFLICT, "NIC is already registered");
        }

        // 1. Create User
        UserEntity user = new UserEntity();
        user.setEmailHash(emailHash);
        user.setEmail(req.email());
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setRole("CUSTOMER");
        user.setStatus("ACTIVE");
        user.setMustChangePassword(false);
        UserEntity savedUser = userRepository.save(user);

        // 2. Create Patient Profile
        PatientEntity patient = new PatientEntity();
        patient.setUser(savedUser);
        patient.setNicHash(nicHash);
        patient.setFullName(req.fullName());
        patient.setNic(req.nic());
        patient.setDateOfBirth(req.dateOfBirth());
        patient.setGender(req.gender());
        patient.setPhone(req.phone());
        patient.setAddress(req.address());
        patientRepository.save(patient);

        auditLogService.log(savedUser, "CUSTOMER", "REGISTER_SUCCESS", "New customer registered", ip);

        String token = tokenProvider.generateToken(savedUser.getId(), req.email(), "CUSTOMER");
        return new AuthDtos.AuthResponse(token, savedUser.getId(), req.email(), "CUSTOMER", req.fullName(), false);
    }

    @Transactional
    public AuthDtos.AuthResponse login(AuthDtos.LoginRequest req, String ip) {
        String emailHash = CryptoUtil.hmacSha256Hex(req.email());
        UserEntity user = userRepository.findByEmailHash(emailHash).orElse(null);

        // One general error for wrong login
        if (user == null) {
            auditLogService.log(null, "UNKNOWN", "LOGIN_FAILED", "Failed login for email: " + emailHash.substring(0, 8), ip);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }

        // Check if locked
        if ("LOCKED".equalsIgnoreCase(user.getStatus())) {
            if (user.getLockUntil() != null && user.getLockUntil().isAfter(OffsetDateTime.now())) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Account is temporarily locked due to 5 failed attempts. Please try again later.");
            } else {
                // Lock expired, reset
                user.setStatus("ACTIVE");
                user.setFailedLoginAttempts(0);
                user.setLockUntil(null);
            }
        }

        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            int attempts = user.getFailedLoginAttempts() + 1;
            user.setFailedLoginAttempts(attempts);
            if (attempts >= 5) {
                user.setStatus("LOCKED");
                user.setLockUntil(OffsetDateTime.now().plusMinutes(15));
                auditLogService.log(user, user.getRole(), "ACCOUNT_LOCKED", "Locked for 15 minutes after 5 failed attempts", ip);
            } else {
                auditLogService.log(user, user.getRole(), "LOGIN_FAILED", "Failed password attempt #" + attempts, ip);
            }
            userRepository.save(user);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }

        // Successful login
        user.setFailedLoginAttempts(0);
        user.setLockUntil(null);
        userRepository.save(user);

        String name = resolveUserName(user);
        auditLogService.log(user, user.getRole(), "LOGIN_SUCCESS", "User authenticated successfully", ip);

        String token = tokenProvider.generateToken(user.getId(), user.getEmail(), user.getRole());
        return new AuthDtos.AuthResponse(token, user.getId(), user.getEmail(), user.getRole(), name, user.isMustChangePassword());
    }

    @Transactional
    public void changePassword(Long userId, AuthDtos.ChangePasswordRequest req, String ip) {
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "User not found"));

        if (!passwordEncoder.matches(req.currentPassword(), user.getPasswordHash())) {
            auditLogService.log(user, user.getRole(), "PASSWORD_CHANGE_FAILED", "Invalid current password attempt", ip);
            throw new ApiException(HttpStatus.BAD_REQUEST, "Current password does not match");
        }

        user.setPasswordHash(passwordEncoder.encode(req.newPassword()));
        user.setMustChangePassword(false);
        userRepository.save(user);

        auditLogService.log(user, user.getRole(), "PASSWORD_CHANGE_SUCCESS", "Password changed successfully", ip);
    }

    private String resolveUserName(UserEntity user) {
        if ("CUSTOMER".equals(user.getRole())) {
            return patientRepository.findByUser(user).map(PatientEntity::getFullName).orElse("Customer");
        } else if ("DOCTOR".equals(user.getRole())) {
            return doctorRepository.findByUser(user).map(DoctorEntity::getFullName).orElse("Doctor");
        }
        return user.getRole();
    }
}

