package com.medichannel.dto;

import java.time.OffsetDateTime;

public class ConsultationDtos {

    public record ConsultationResponse(
            Long id,
            Long appointmentId,
            String bookingReference,
            Long doctorId,
            String doctorName,
            Long patientId,
            String patientName,
            OffsetDateTime startedAt,
            OffsetDateTime endedAt,
            String diagnosis,
            String advice,
            String prescription,
            String status
    ) {}

    public record EndConsultationRequest(
            String diagnosis,
            String advice,
            String prescription
    ) {}
}

