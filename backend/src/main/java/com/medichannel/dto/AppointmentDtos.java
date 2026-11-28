package com.medichannel.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.OffsetDateTime;

public class AppointmentDtos {

    public record BookAppointmentRequest(
            @NotNull Long sessionId,
            @NotBlank String reasonForVisit
    ) {}

    public record WalkInBookRequest(
            @NotNull Long sessionId,
            @NotBlank String patientNic,
            @NotBlank String reasonForVisit
    ) {}

    public record AppointmentResponse(
            Long id,
            String bookingReference,
            Long sessionId,
            String sessionType,
            LocalDate sessionDate,
            LocalTime sessionStartTime,
            String roomNumber,
            String doctorName,
            String specialisationName,
            Long patientId,
            String patientName,
            String patientPhone,
            int appointmentNumber,
            OffsetDateTime estimatedTime,
            String reasonForVisit,
            String status,
            String paymentStatus,
            String paymentMethod,
            BigDecimal fee,
            int currentServingNumber,
            int numbersBeforeMe
    ) {}

    public record UpdateStatusRequest(
            @NotBlank String status // ARRIVED, IN_CONSULTATION, COMPLETED, NO_SHOW
    ) {}

    public record RecordPaymentRequest(
            @NotBlank String paymentMethod // CASH, CARD
    ) {}
}

