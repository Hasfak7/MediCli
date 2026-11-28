package com.medichannel.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public class AuthDtos {

    public record LoginRequest(
            @NotBlank(message = "Email is required")
            @Email(message = "Invalid email format")
            String email,

            @NotBlank(message = "Password is required")
            String password
    ) {}

    public record RegisterPatientRequest(
            @NotBlank(message = "Full name is required")
            String fullName,

            @NotBlank(message = "NIC is required")
            // BR-10: 9 digits + V/X, or 12 digits
            @Pattern(regexp = "^([0-9]{9}[vVxX]|[0-9]{12})$", message = "NIC must be valid Sri Lankan NIC (9 digits + V/X or 12 digits)")
            String nic,

            @NotBlank(message = "Date of birth is required")
            String dateOfBirth,

            @NotBlank(message = "Gender is required")
            String gender,

            @NotBlank(message = "Phone number is required")
            // BR-10: 07XXXXXXXX
            @Pattern(regexp = "^07[0-9]{8}$", message = "Phone must be valid Sri Lankan mobile number (07XXXXXXXX)")
            String phone,

            @NotBlank(message = "Email is required")
            @Email(message = "Invalid email format")
            String email,

            @NotBlank(message = "Address is required")
            String address,

            @NotBlank(message = "Password is required")
            // BR-10: 8+ chars with letter, number, and symbol
            @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d)(?=.*[@$!%*#?&])[A-Za-z\\d@$!%*#?&]{8,}$",
                    message = "Password must have at least 8 characters, with at least one letter, one number and one symbol")
            String password
    ) {}

    public record AuthResponse(
            String token,
            Long userId,
            String email,
            String role,
            String name,
            boolean mustChangePassword
    ) {}

    public record StaffCreateRequest(
            @NotBlank String email,
            @NotBlank String role, // DOCTOR, MANAGER
            @NotBlank String temporaryPassword,
            // For Doctor
            String fullName,
            String slmcRegNumber,
            Long specialisationId,
            String qualifications,
            Double fee,
            String bio
    ) {}

    public record ChangePasswordRequest(
            @NotBlank(message = "Current password is required")
            String currentPassword,

            @NotBlank(message = "New password is required")
            @Pattern(regexp = "^(?=.*[A-Za-z])(?=.*\\d)(?=.*[@$!%*#?&])[A-Za-z\\d@$!%*#?&]{8,}$",
                    message = "Password must have at least 8 characters, with at least one letter, one number and one symbol")
            String newPassword
    ) {}
}

