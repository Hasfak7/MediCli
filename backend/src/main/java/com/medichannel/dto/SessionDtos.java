package com.medichannel.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;

public class SessionDtos {

    public record SessionResponse(
            Long id,
            Long doctorId,
            String doctorName,
            String specialisationName,
            Long roomId,
            String roomNumber,
            LocalDate sessionDate,
            LocalTime startTime,
            LocalTime endTime,
            String sessionType, // PHYSICAL, ONLINE
            int maxPatients,
            int minutesPerPatient,
            BigDecimal fee,
            String status,
            int delayMinutes,
            int currentServingNumber,
            int bookedCount,
            int availableCount
    ) {}

    public record CreateSessionRequest(
            @NotNull Long doctorId,
            Long roomId, // Null for ONLINE
            @NotNull LocalDate sessionDate,
            @NotNull LocalTime startTime,
            @NotNull LocalTime endTime,
            @NotBlank String sessionType,
            @Min(1) @Max(60) int maxPatients,
            @Min(5) @Max(30) int minutesPerPatient,
            @NotNull @DecimalMin("0.0") BigDecimal fee
    ) {}

    public record DelaySessionRequest(
            @Min(1) int delayMinutes
    ) {}
}

