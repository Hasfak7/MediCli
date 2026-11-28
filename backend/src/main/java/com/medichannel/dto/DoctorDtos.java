package com.medichannel.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;

public class DoctorDtos {

    public record DoctorSummary(
            Long id,
            Long userId,
            String fullName,
            String slmcRegNumber,
            Long specialisationId,
            String specialisationName,
            String qualifications,
            BigDecimal fee,
            String bio,
            Double averageRating
    ) {}
}

