package com.medichannel.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public class PatientDtos {

    public record PatientProfileResponse(
            Long id,
            Long userId,
            String fullName,
            String nic,
            String dateOfBirth,
            String gender,
            String phone,
            String address,
            String email
    ) {}

    public record UpdateProfileRequest(
            @NotBlank(message = "Phone number is required")
            @Pattern(regexp = "^07[0-9]{8}$", message = "Phone must be valid Sri Lankan mobile number (07XXXXXXXX)")
            String phone,

            @NotBlank(message = "Address is required")
            String address
    ) {}
}

